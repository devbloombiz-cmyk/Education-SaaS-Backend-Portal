import Video from './video.schema.js';
import Course from '../course/course.schema.js';
import Section from '../section/section.schema.js';
import Enrollment from '../enrollment/enrollment.schema.js';
import Progress from '../progress/progress.schema.js';
import logger from '../../utils/logger.js';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';

const normalizeVideoProviderFields = (payload = {}, options = { forUpdate: false }) => {
  const normalized = { ...payload };

  // If provider explicitly provided, normalize it
  if (typeof normalized.provider !== 'undefined') {
    normalized.provider = String(normalized.provider).toUpperCase();
  }

  // If provider missing but providerVideoId present, try to infer provider:
  // - Vimeo IDs are numeric, YouTube IDs are typically non-numeric
  if (typeof normalized.provider === 'undefined' && normalized.providerVideoId) {
    if (/^\d+$/.test(String(normalized.providerVideoId).trim())) {
      normalized.provider = 'VIMEO';
    } else {
      normalized.provider = 'YOUTUBE';
    }
  }

  // For create paths where provider still missing, default to YOUTUBE
  if (typeof normalized.provider === 'undefined') {
    normalized.provider = 'YOUTUBE';
  }

  if (!normalized.providerVideoId && normalized.youtubeVideoId) {
    normalized.providerVideoId = normalized.youtubeVideoId;
  }

  if (!normalized.youtubeVideoId && normalized.provider === 'YOUTUBE' && normalized.providerVideoId) {
    normalized.youtubeVideoId = normalized.providerVideoId;
  }

  if (normalized.provider === 'VIMEO') {
    normalized.youtubeVideoId = null;
  }

  return normalized;
};

const recalculateCourseVideoStats = async (course) => {
  const courseId = course?._id || course;

  const [totalVideos, demoVideosCount, totalDurationAgg] = await Promise.all([
    Video.countDocuments({
      courseId,
      isPublished: true,
    }),
    Video.countDocuments({
      courseId,
      isDemo: true,
      isPublished: true,
    }),
    Video.aggregate([
      {
        $match: {
          courseId,
          isPublished: true,
        },
      },
      {
        $group: {
          _id: null,
          totalDuration: { $sum: '$duration' },
        },
      },
    ]),
  ]);

  await Course.findByIdAndUpdate(courseId, {
    totalVideos,
    demoVideosCount,
    videoDuration: totalDurationAgg[0]?.totalDuration || 0,
  });
};

/**
 * Service: Create a new video (Admin only)
 */
const createVideo = async (videoData, adminId, userRole) => {
  try {
    const normalizedData = normalizeVideoProviderFields(videoData);

    // Verify course exists and belongs to admin
    const course = await Course.findById(normalizedData.courseId);

    if (!course) {
      throw new Error('Course not found');
    }

    const userPermissions = Array.isArray(userRole?.permissions) ? userRole.permissions : [];
    const userRoleName = typeof userRole === 'string' ? userRole : userRole?.name;

    const canManageCourse =
      course.createdBy.toString() === adminId ||
      userRoleName === 'SUPER_ADMIN' ||
      userPermissions.includes('MANAGE_COURSES');

    if (!canManageCourse) {
      throw new Error('You do not have permission to add videos to this course');
    }

    // Verify section exists and belongs to course
    const section = await Section.findById(normalizedData.sectionId);

    if (!section) {
      throw new Error('Section not found');
    }

    if (section.courseId.toString() !== course._id.toString()) {
      throw new Error('Section does not belong to this course');
    }

    // Create and save the video
    const video = new Video({
      ...normalizedData,
    });

    await video.save();

    await recalculateCourseVideoStats(course._id);

    logger.info(`Video created: ${video._id} in course ${normalizedData.courseId}`, {
      title: video.title,
    });

    return video;
  } catch (error) {
    logger.error('Error creating video:', error);
    throw error;
  }
};


/**
 * Service: Get videos by course ID
 */
const getVideosByCourse = async (courseId, page = 1, limit = 20, demoOnly = false) => {
  try {
    const skip = (page - 1) * limit;

    const query = {
      courseId,
      isPublished: true,
    };

    if (demoOnly) {
      query.isDemo = true;
    }

    const sections = await Section.find({ courseId })
      .sort({ sequenceNumber: 1 })
      .lean();

    const sectionOrder = new Map(
      sections.map((section, index) => [section._id.toString(), index])
    );

    const allVideos = await Video.find(query)
      .lean();

    allVideos.sort((a, b) => {
      const aOrder = sectionOrder.has(a.sectionId?.toString())
        ? sectionOrder.get(a.sectionId.toString())
        : Number.MAX_SAFE_INTEGER;
      const bOrder = sectionOrder.has(b.sectionId?.toString())
        ? sectionOrder.get(b.sectionId.toString())
        : Number.MAX_SAFE_INTEGER;

      if (aOrder !== bOrder) {
        return aOrder - bOrder;
      }

      return a.sequenceNumber - b.sequenceNumber;
    });

    const videos = allVideos.slice(skip, skip + limit);

    const total = await Video.countDocuments(query);

    return {
      videos,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    logger.error('Error fetching videos:', error);
    throw error;
  }
};

/**
 * Service: Get single video by ID
 */
const getVideoById = async (videoId) => {
  try {
    const video = await Video.findById(videoId);

    if (!video) {
      throw new Error('Video not found');
    }

    return video;
  } catch (error) {
    logger.error('Error fetching video:', error);
    throw error;
  }
};

/**
 * Service: Get next sequential video
 */
const getNextVideo = async (courseId, currentSequenceNumber) => {
  try {
    const nextVideo = await Video.findOne({
      courseId,
      sequenceNumber: { $gt: currentSequenceNumber },
      isPublished: true,
    }).sort({ sequenceNumber: 1 });

    if (!nextVideo) {
      return null; // No more videos
    }

    return nextVideo;
  } catch (error) {
    logger.error('Error fetching next video:', error);
    throw error;
  }
};

/**
 * Service: Get previous sequential video
 */
const getPreviousVideo = async (courseId, currentSequenceNumber) => {
  try {
    const previousVideo = await Video.findOne({
      courseId,
      sequenceNumber: { $lt: currentSequenceNumber },
      isPublished: true,
    }).sort({ sequenceNumber: -1 });

    if (!previousVideo) {
      return null; // No previous videos
    }

    return previousVideo;
  } catch (error) {
    logger.error('Error fetching previous video:', error);
    throw error;
  }
};

/**
 * Service: Update video details (Admin only)
 */
const updateVideo = async (videoId, updateData, adminId, userRole) => {
  try {
    const video = await Video.findById(videoId);

    if (!video) {
      throw new Error('Video not found');
    }

    const course = await Course.findById(video.courseId);

    const userPermissions = Array.isArray(userRole?.permissions) ? userRole.permissions : [];
    const userRoleName = typeof userRole === 'string' ? userRole : userRole?.name;

    const canManageCourse =
      course.createdBy.toString() === adminId ||
      userRoleName === 'SUPER_ADMIN' ||
      userPermissions.includes('MANAGE_COURSES');

    if (!canManageCourse) {
      throw new Error('You do not have permission to update this video');
    }

    const normalizedUpdate = normalizeVideoProviderFields(updateData, { forUpdate: true });

    // Vimeo duration is authoritative from provider metadata and should not be manually overridden.
    const currentProvider = String(video.provider || '').toUpperCase();
    const incomingProvider = String(normalizedUpdate.provider || currentProvider).toUpperCase();
    if (incomingProvider === 'VIMEO' && typeof normalizedUpdate.duration !== 'undefined') {
      delete normalizedUpdate.duration;
    }

    // If section is being changed, verify target section belongs to same course
    if (normalizedUpdate.sectionId && String(normalizedUpdate.sectionId) !== String(video.sectionId)) {
      const targetSection = await Section.findById(normalizedUpdate.sectionId);
      if (!targetSection) throw new Error('Section not found');
      if (String(targetSection.courseId) !== String(video.courseId)) throw new Error('Section does not belong to this course');
    }

    // Handle sequence number updates safely at course scope (global sequence in course)
    const oldSectionId = video.sectionId?.toString();
    const oldSeq = video.sequenceNumber;
    const newSectionId = (typeof normalizedUpdate.sectionId !== 'undefined' ? String(normalizedUpdate.sectionId) : oldSectionId);
    const newSeq = typeof normalizedUpdate.sequenceNumber !== 'undefined' ? normalizedUpdate.sequenceNumber : oldSeq;

    if (newSeq < oldSeq) {
      await Video.updateMany(
        { courseId: video.courseId, sequenceNumber: { $gte: newSeq, $lt: oldSeq }, _id: { $ne: video._id } },
        { $inc: { sequenceNumber: 1 } }
      );
    } else if (newSeq > oldSeq) {
      await Video.updateMany(
        { courseId: video.courseId, sequenceNumber: { $gt: oldSeq, $lte: newSeq }, _id: { $ne: video._id } },
        { $inc: { sequenceNumber: -1 } }
      );
    }

    Object.assign(video, normalizedUpdate);
    video.sequenceNumber = newSeq;
    await video.save();

    await recalculateCourseVideoStats(video.courseId);

    logger.info(`Video updated: ${videoId}`, { updateData });

    return video;
  } catch (error) {
    logger.error('Error updating video:', error);
    throw error;
  }
};

/**
 * Service: Delete video (Admin only)
 */
const deleteVideo = async (videoId, adminId, userRole) => {
  try {
    const video = await Video.findById(videoId);

    if (!video) {
      throw new Error('Video not found');
    }

    const course = await Course.findById(video.courseId);

    const userPermissions = Array.isArray(userRole?.permissions) ? userRole.permissions : [];
    const userRoleName = typeof userRole === 'string' ? userRole : userRole?.name;

    const canManageCourse =
      course.createdBy.toString() === adminId ||
      userRoleName === 'SUPER_ADMIN' ||
      userPermissions.includes('MANAGE_COURSES');

    if (!canManageCourse) {
      throw new Error('You do not have permission to delete this video');
    }

    await Video.findByIdAndDelete(videoId);

    await recalculateCourseVideoStats(video.courseId);

    logger.info(`Video deleted: ${videoId}`);

    return { message: 'Video deleted successfully' };
  } catch (error) {
    logger.error('Error deleting video:', error);
    throw error;
  }
};

/**
 * Service: Get demo videos for a course
 */
const getDemoVideos = async (courseId) => {
  try {
    const videos = await Video.find({
      courseId,
      isDemo: true,
      isPublished: true,
    }).sort({ sequenceNumber: 1 });

    return videos;
  } catch (error) {
    logger.error('Error fetching demo videos:', error);
    throw error;
  }
};

const getVideoPlaybackToken = async ({ videoId, requesterUserId, requesterRole }) => {
  const video = await Video.findById(videoId).lean();

  if (!video || !video.isActive || !video.isPublished) {
    throw new Error('VIDEO_NOT_FOUND');
  }

  const roleName = String(
    typeof requesterRole === 'string' ? requesterRole : requesterRole?.name || ''
  ).toUpperCase();

  if (roleName === 'STUDENT' && video.requiresEnrollment && !video.isDemo) {
    const enrollment = await Enrollment.findOne({
      studentId: requesterUserId,
      courseId: video.courseId,
      status: 'active',
    }).select('_id');

    if (!enrollment) {
      throw new Error('ACCESS_DENIED');
    }

    const progress = await Progress.findOne({
      enrollmentId: enrollment._id,
      videoId,
    }).select('canAccess');

    if (!progress || !progress.canAccess) {
      throw new Error('ACCESS_DENIED');
    }
  }

  const nowInSeconds = Math.floor(Date.now() / 1000);
  const token = jwt.sign(
    {
      sub: String(requesterUserId),
      videoId: String(video._id),
      provider: video.provider,
      providerVideoId: video.providerVideoId,
      playbackPolicy: video.playbackPolicy,
      iat: nowInSeconds,
      nbf: nowInSeconds,
    },
    env.VIMEO_PLAYBACK_TOKEN_SECRET,
    { expiresIn: env.VIMEO_PLAYBACK_TOKEN_EXPIRY }
  );

  return {
    token,
    expiresIn: env.VIMEO_PLAYBACK_TOKEN_EXPIRY,
    video: {
      id: video._id,
      provider: video.provider,
      providerVideoId: video.providerVideoId,
      playbackPolicy: video.playbackPolicy,
    },
  };
};

export {
  createVideo,
  getVideosByCourse,
  getVideoById,
  getNextVideo,
  getPreviousVideo,
  updateVideo,
  deleteVideo,
  getDemoVideos,
  getVideoPlaybackToken,
};
