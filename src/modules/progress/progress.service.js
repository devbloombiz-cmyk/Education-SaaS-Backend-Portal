import Progress from './progress.schema.js';
import Enrollment from '../enrollment/enrollment.schema.js';
import Video from '../video/video.schema.js';
import Course from '../course/course.schema.js';
import Section from '../section/section.schema.js';
import logger from '../../utils/logger.js';

const getOrderedCourseVideos = async (courseId) => {
  const sections = await Section.find({ courseId })
    .sort({ sequenceNumber: 1 })
    .lean();

  const sectionOrder = new Map(
    sections.map((section, index) => [section._id.toString(), index])
  );

  const videos = await Video.find({
    courseId,
    isPublished: true,
    isActive: true,
  }).lean();

  videos.sort((a, b) => {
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

  return videos;
};

const getVideoSequenceContext = async (courseId, videoId) => {
  const orderedVideos = await getOrderedCourseVideos(courseId);
  const targetIndex = orderedVideos.findIndex(
    (item) => item._id.toString() === videoId.toString()
  );

  return {
    orderedVideos,
    targetIndex,
  };
};

const getOrCreateProgressRecord = async ({ enrollment, videoId }) => {
  const enrollmentId = enrollment?._id || enrollment?.enrollmentId || enrollment;
  const courseId = enrollment?.courseId?._id || enrollment?.courseId;
  const studentId = enrollment?.studentId?._id || enrollment?.studentId;

  if (!enrollmentId || !courseId || !studentId) {
    throw new Error('Invalid enrollment data');
  }

  const existing = await Progress.findOne({ enrollmentId, videoId });
  if (existing) {
    return existing;
  }

  const { orderedVideos, targetIndex } = await getVideoSequenceContext(courseId, videoId);

  if (targetIndex === -1) {
    throw new Error('Video not found in course sequence');
  }

  const targetVideo = orderedVideos[targetIndex];
  const sequenceNumber = targetIndex + 1;

  let canAccess = sequenceNumber === 1;
  if (!canAccess && targetIndex > 0) {
    const previousVideoId = orderedVideos[targetIndex - 1]?._id;
    if (previousVideoId) {
      const previousProgress = await Progress.findOne({
        enrollmentId,
        videoId: previousVideoId,
      }).lean();
      canAccess = Boolean(previousProgress?.isCompleted);
    }
  }

  const created = await Progress.create({
    enrollmentId,
    studentId,
    courseId,
    videoId,
    sequenceNumber,
    videoDuration: Math.max(1, Number(targetVideo?.duration) || 0),
    canAccess,
    isCompleted: false,
    watchPercentage: 0,
    totalWatchTime: 0,
  });

  return created;
};

const syncProgressMetadataForEnrollment = async (enrollmentId, courseId, studentId = null) => {
  const orderedVideos = await getOrderedCourseVideos(courseId);
  if (!orderedVideos.length) return;

  const existingRecords = await Progress.find({ enrollmentId }).lean();
  const byVideoId = new Map(
    existingRecords.map((record) => [record.videoId.toString(), record])
  );

  const operations = [];
  const completionStateByVideoId = new Map(
    existingRecords.map((record) => [record.videoId.toString(), Boolean(record.isCompleted)])
  );

  for (let index = 0; index < orderedVideos.length; index += 1) {
    const video = orderedVideos[index];
    const videoId = video._id.toString();
    const existing = byVideoId.get(videoId);
    const sequenceNumber = index + 1;
    const expectedDuration = Math.max(1, Number(video.duration) || 0);
    const prevVideoId = orderedVideos[index - 1]?._id?.toString();
    const previousCompleted = index === 0
      ? false
      : Boolean(prevVideoId && completionStateByVideoId.get(prevVideoId));
    const expectedCanAccess = index === 0 || previousCompleted || Boolean(existing?.isCompleted);

    if (!existing) {
      operations.push({
        insertOne: {
          document: {
            enrollmentId,
            studentId: studentId || existingRecords[0]?.studentId,
            courseId,
            videoId: video._id,
            sequenceNumber,
            videoDuration: expectedDuration,
            canAccess: expectedCanAccess,
            isCompleted: false,
            watchPercentage: 0,
            totalWatchTime: 0,
          },
        },
      });

      completionStateByVideoId.set(videoId, false);
      continue;
    }

    const patch = {};
    if (existing.sequenceNumber !== sequenceNumber) {
      patch.sequenceNumber = sequenceNumber;
    }
    if (Math.abs((Number(existing.videoDuration) || 0) - expectedDuration) > 1) {
      patch.videoDuration = expectedDuration;
    }
    if (Boolean(existing.canAccess) !== expectedCanAccess) {
      patch.canAccess = expectedCanAccess;
    }

    if (Object.keys(patch).length) {
      operations.push({
        updateOne: {
          filter: { _id: existing._id },
          update: { $set: patch },
        },
      });
    }

    completionStateByVideoId.set(videoId, Boolean(existing.isCompleted));
  }

  if (operations.length) {
    await Progress.bulkWrite(operations, { ordered: false });
  }
};

const resolveEffectiveDuration = ({
  storedDuration,
  watchedSeconds,
  reportedWatchPercentage,
  runtimeDuration,
}) => {
  const safeStored = Math.max(1, Number(storedDuration) || 0);
  const safeWatched = Math.max(0, Number(watchedSeconds) || 0);
  const safeRuntime = Number(runtimeDuration);
  const safeReportedPercent = Number(reportedWatchPercentage);

  let effective = safeStored;

  if (Number.isFinite(safeRuntime) && safeRuntime > 0) {
    effective = Math.max(1, Math.round(safeRuntime));
  }

  if (Number.isFinite(safeReportedPercent) && safeReportedPercent > 0 && safeWatched > 0) {
    const inferred = Math.round((safeWatched * 100) / safeReportedPercent);
    if (inferred > 0 && inferred < effective && safeReportedPercent >= 95) {
      effective = inferred;
    }
  }

  return Math.max(1, effective);
};

/**
 * Service: Initialize progress for enrolled student
 * Called when student enrolls in course
 */
const initializeProgressForEnrollment = async (enrollmentId) => {
  try {
    const enrollment = await Enrollment.findById(enrollmentId);

    if (!enrollment) {
      throw new Error('Enrollment not found');
    }

    // Get all videos for the course in canonical sequence
    const videos = await getOrderedCourseVideos(enrollment.courseId);

    // Create progress records for each video
    const progressRecords = videos.map((video, index) => ({
      enrollmentId,
      studentId: enrollment.studentId,
      courseId: enrollment.courseId,
      videoId: video._id,
      sequenceNumber: index + 1,
      videoDuration: video.duration,
      canAccess: index === 0, // Only first video accessible initially
      isCompleted: false,
      watchPercentage: 0,
      totalWatchTime: 0,
    }));

    await Progress.insertMany(progressRecords);

    logger.info(`Progress initialized for enrollment ${enrollmentId}`, {
      totalVideos: progressRecords.length,
    });

    return progressRecords;
  } catch (error) {
    logger.error('Error initializing progress:', error);
    throw error;
  }
};

/**
 * Service: Update video watch progress
 * Server-side validation ensures accuracy
 */
const updateVideoProgress = async (
  enrollmentId,
  videoId,
  totalWatchTime,
  watchPercentage,
  runtimeDuration,
  deviceInfo,
  ipAddress
) => {
  try {
    const enrollment = await Enrollment.findById(enrollmentId);

    if (!enrollment) {
      throw new Error('Enrollment not found');
    }

    const progress = await getOrCreateProgressRecord({ enrollment, videoId });

    if (!progress) {
      throw new Error('Progress record not found');
    }

    if (!progress.canAccess) {
      throw new Error('Access to this video is locked');
    }

    const canonicalDuration = Math.max(1, Number(progress.videoDuration) || 0);
    const effectiveDuration = resolveEffectiveDuration({
      storedDuration: canonicalDuration,
      watchedSeconds: totalWatchTime,
      reportedWatchPercentage: watchPercentage,
      runtimeDuration,
    });

    if (Math.abs(effectiveDuration - canonicalDuration) > 1) {
      progress.videoDuration = effectiveDuration;
    }

    const normalizedWatchTime = Math.min(
      Math.max(Number(totalWatchTime) || 0, 0),
      Math.max(canonicalDuration, effectiveDuration)
    );

    // Prevent time travel: watch time can only increase
    if (normalizedWatchTime < progress.totalWatchTime) {
      throw new Error('Invalid watch time data');
    }

    // Canonical percentage is derived only from stored duration + normalized watch time
    const serverWatchPercentage = Math.min(
      (normalizedWatchTime / Math.max(1, progress.videoDuration || canonicalDuration)) * 100,
      100
    );

    if (Math.abs((Number(watchPercentage) || 0) - serverWatchPercentage) > 5) {
      logger.warn(`Suspicious watch percentage for video ${videoId}`, {
        reported: watchPercentage,
        calculated: serverWatchPercentage,
      });
    }

    watchPercentage = Number(serverWatchPercentage.toFixed(2));

    // Update progress
    progress.totalWatchTime = normalizedWatchTime;
    progress.watchPercentage = watchPercentage;
    progress.lastWatchedAt = new Date();

    if (!progress.firstWatchedAt) {
      progress.firstWatchedAt = new Date();
    }

    // Add watch session
    const sessionId = `${videoId}-${Date.now()}`;

    progress.watchSessions.push({
      sessionId,
      startTime: new Date(Date.now() - normalizedWatchTime * 1000),
      endTime: new Date(),
      watchedDuration: normalizedWatchTime,
      deviceInfo,
      ipAddress,
    });

    // Check if video completed (meets threshold)
    const completionThreshold = progress.completionThreshold || 95;
    const justCompleted = watchPercentage >= completionThreshold && !progress.isCompleted;

    if (justCompleted) {
      progress.isCompleted = true;
      progress.completedAt = new Date();
    }

    await progress.save();

    if (justCompleted) {
      // Update enrollment progress after persisting this completion
      await updateEnrollmentProgress(enrollmentId);

      // Unlock next video immediately
      await unlockNextVideo(enrollmentId, {
        sequenceNumber: progress.sequenceNumber,
        courseId: enrollment.courseId,
        currentVideoId: progress.videoId,
      });
    }

    logger.debug(`Progress updated for video ${videoId}`, {
      watchPercentage,
      totalWatchTime: normalizedWatchTime,
    });

    return progress;
  } catch (error) {
    logger.error('Error updating video progress:', error);
    throw error;
  }
};

/**
 * Service: Unlock next video in sequence
 */
const unlockNextVideo = async (enrollmentId, currentSequenceNumber) => {
  try {
    let nextProgress = null;

    if (
      currentSequenceNumber &&
      typeof currentSequenceNumber === 'object' &&
      currentSequenceNumber.courseId &&
      currentSequenceNumber.currentVideoId
    ) {
      const { courseId, currentVideoId } = currentSequenceNumber;
      const { orderedVideos, targetIndex } = await getVideoSequenceContext(courseId, currentVideoId);
      const nextVideo = targetIndex >= 0 ? orderedVideos[targetIndex + 1] : null;

      if (nextVideo?._id) {
        nextProgress = await Progress.findOneAndUpdate(
          { enrollmentId, videoId: nextVideo._id },
          { $set: { canAccess: true } },
          { new: true }
        );
      }
    }

    if (!nextProgress) {
      const numericSequence = typeof currentSequenceNumber === 'number'
        ? currentSequenceNumber
        : Number(currentSequenceNumber?.sequenceNumber) || 0;

      nextProgress = await Progress.findOne({
        enrollmentId,
        sequenceNumber: { $gt: numericSequence },
      }).sort({ sequenceNumber: 1 });
    }

    if (nextProgress) {
      nextProgress.canAccess = true;
      await nextProgress.save();

      logger.debug(`Next video unlocked for enrollment ${enrollmentId}`, {
        sequenceNumber: nextProgress.sequenceNumber,
      });
    }
  } catch (error) {
    logger.error('Error unlocking next video:', error);
    throw error;
  }
};

/**
 * Service: Update overall enrollment progress
 */
const updateEnrollmentProgress = async (enrollmentId) => {
  try {
    const enrollment = await Enrollment.findById(enrollmentId);

    if (!enrollment) {
      throw new Error('Enrollment not found');
    }

    // Get all progress records
    const progressRecords = await Progress.find({ enrollmentId });

    if (progressRecords.length === 0) {
      return;
    }

    // Calculate overall progress
    const completedCount = progressRecords.filter((p) => p.isCompleted).length;
    const completionPercentage = (completedCount / progressRecords.length) * 100;
    const totalVideosWatched = progressRecords.filter((p) => p.watchPercentage > 0).length;

    // Get completion threshold from course
    const course = await Course.findById(enrollment.courseId);
    const completionThreshold = course?.completionThreshold || 95;

    enrollment.overallProgress = completionPercentage;
    enrollment.totalVideosWatched = totalVideosWatched;
    enrollment.completionPercentage = Math.round(completionPercentage);

    // Mark enrollment as completed if all videos completed
    if (completionPercentage >= completionThreshold && !enrollment.isCompleted) {
      enrollment.isCompleted = true;
      enrollment.completionDate = new Date();
    }

    await enrollment.save();

    logger.debug(`Enrollment progress updated for ${enrollmentId}`, {
      completionPercentage: Math.round(completionPercentage),
    });

    return enrollment;
  } catch (error) {
    logger.error('Error updating enrollment progress:', error);
    throw error;
  }
};

/**
 * Service: Update progress by course and video (simplified API)
 */
const updateCourseVideoProgress = async (
  studentId,
  courseId,
  videoId,
  watchedSeconds,
  watchPercentage = null,
  runtimeDuration = null
) => {
  try {
    const enrollment = await Enrollment.findOne({
      studentId,
      courseId,
      status: 'active',
    });

    if (!enrollment) {
      throw new Error('Enrollment not found');
    }

    const video = await Video.findOne({
      _id: videoId,
      courseId,
      isPublished: true,
      isActive: true,
    });

    if (!video) {
      throw new Error('Video not found');
    }

    await syncProgressMetadataForEnrollment(enrollment._id, courseId, enrollment.studentId);

    let progress = await Progress.findOne({
      enrollmentId: enrollment._id,
      videoId,
    });

    if (!progress) {
      progress = await getOrCreateProgressRecord({ enrollment, videoId });
    }

    if (progress && !progress.canAccess) {
      throw new Error('Access to this video is locked');
    }

    const canonicalDuration = Math.max(1, Number(progress.videoDuration || video.duration) || 0);
    const effectiveDuration = resolveEffectiveDuration({
      storedDuration: canonicalDuration,
      watchedSeconds,
      reportedWatchPercentage: watchPercentage,
      runtimeDuration,
    });

    if (Math.abs(effectiveDuration - canonicalDuration) > 1) {
      progress.videoDuration = effectiveDuration;
    }

    const cappedSeconds = Math.min(
      Math.max(Number(watchedSeconds) || 0, 0),
      Math.max(canonicalDuration, effectiveDuration)
    );
    const resolvedWatchPercentage = Number(
      ((cappedSeconds / Math.max(1, progress.videoDuration || canonicalDuration)) * 100).toFixed(2)
    );

    if (cappedSeconds < progress.totalWatchTime) {
      throw new Error('Invalid watch time data');
    }

    progress.totalWatchTime = cappedSeconds;
    progress.watchPercentage = resolvedWatchPercentage;
    progress.lastWatchedAt = new Date();

    if (!progress.firstWatchedAt) {
      progress.firstWatchedAt = new Date();
    }

    const completionThreshold = progress.completionThreshold || 95;
    const justCompleted = resolvedWatchPercentage >= completionThreshold && !progress.isCompleted;

    if (justCompleted) {
      progress.isCompleted = true;
      progress.completedAt = new Date();
    }

    await progress.save();

    if (justCompleted) {
      await updateEnrollmentProgress(enrollment._id);
      await unlockNextVideo(enrollment._id, {
        sequenceNumber: progress.sequenceNumber,
        courseId,
        currentVideoId: progress.videoId,
      });
    }

    await Enrollment.findByIdAndUpdate(enrollment._id, {
      lastWatchedVideoId: videoId,
    });

    return progress;
  } catch (error) {
    logger.error('Error updating course video progress:', error);
    throw error;
  }
};

/**
 * Service: Get course progress for student
 */
const getCourseProgressForStudent = async (studentId, courseId) => {
  try {
    const enrollment = await Enrollment.findOne({ studentId, courseId });

    if (!enrollment) {
      throw new Error('Enrollment not found');
    }

    await syncProgressMetadataForEnrollment(enrollment._id, courseId, enrollment.studentId);

    const progressRecords = await Progress.find({ studentId, courseId })
      .populate('videoId', 'title duration sequenceNumber')
      .sort({ sequenceNumber: 1 });

    const totalVideos = await Video.countDocuments({
      courseId,
      isPublished: true,
      isActive: true,
    });

    const completedVideos = progressRecords.filter((p) => p.isCompleted).length;
    const percentage = totalVideos > 0
      ? Math.round((completedVideos / totalVideos) * 100)
      : 0;

    return {
      enrollmentId: enrollment._id,
      courseId,
      totalVideos,
      completedVideos,
      percentage,
      progress: progressRecords,
    };
  } catch (error) {
    logger.error('Error fetching course progress:', error);
    throw error;
  }
};

/**
 * Service: Get video progress for student
 */
const getVideoProgress = async (enrollmentId, videoId) => {
  try {
    const progress = await Progress.findOne({
      enrollmentId,
      videoId,
    });

    if (!progress) {
      throw new Error('Progress not found');
    }

    return progress;
  } catch (error) {
    logger.error('Error fetching video progress:', error);
    throw error;
  }
};

/**
 * Service: Get all progress for enrollment
 */
const getEnrollmentProgress = async (enrollmentId, page = 1, limit = 20) => {
  try {
    const skip = (page - 1) * limit;

    const progressRecords = await Progress.find({ enrollmentId })
      .populate('videoId', 'title duration sequenceNumber')
      .sort({ sequenceNumber: 1 })
      .skip(skip)
      .limit(limit);

    const total = await Progress.countDocuments({ enrollmentId });

    // Get enrollment for overall stats
    const enrollment = await Enrollment.findById(enrollmentId);

    return {
      progress: progressRecords,
      enrollment: {
        id: enrollment._id,
        overallProgress: enrollment.overallProgress,
        completionPercentage: enrollment.completionPercentage,
        isCompleted: enrollment.isCompleted,
        totalVideosWatched: enrollment.totalVideosWatched,
      },
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    logger.error('Error fetching enrollment progress:', error);
    throw error;
  }
};

/**
 * Service: Check if student can watch video
 */
const canStudentWatchVideo = async (enrollmentId, videoId) => {
  try {
    const enrollment = await Enrollment.findById(enrollmentId);

    if (!enrollment) {
      return false;
    }

    const progress = await Progress.findOne({ enrollmentId, videoId });

    if (!progress) {
      const created = await getOrCreateProgressRecord({ enrollment, videoId });
      return Boolean(created?.canAccess);
    }

    return progress.canAccess;
  } catch (error) {
    logger.error('Error checking video access:', error);
    throw error;
  }
};

const canStudentWatchVideoByCourse = async (studentId, courseId, videoId) => {
  try {
    const enrollment = await Enrollment.findOne({
      studentId,
      courseId,
      status: 'active',
    }).select('_id studentId courseId');

    if (!enrollment) {
      return false;
    }

    await syncProgressMetadataForEnrollment(enrollment._id, courseId, studentId);
    return canStudentWatchVideo(enrollment._id, videoId);
  } catch (error) {
    logger.error('Error checking video access by course:', error);
    throw error;
  }
};

/**
 * Service: Get course progress summary for admin
 */
const getCourseProgressSummary = async (courseId) => {
  try {
    const enrollments = await Enrollment.find({ courseId });

    const summaryStats = {
      totalEnrollments: enrollments.length,
      completedEnrollments: enrollments.filter((e) => e.isCompleted).length,
      activeEnrollments: enrollments.filter((e) => e.status === 'active').length,
      averageProgress: 0,
    };

    if (enrollments.length > 0) {
      const totalProgress = enrollments.reduce((sum, e) => sum + e.overallProgress, 0);
      summaryStats.averageProgress = Math.round(totalProgress / enrollments.length);
    }

    return summaryStats;
  } catch (error) {
    logger.error('Error fetching course progress summary:', error);
    throw error;
  }
};

export {
  initializeProgressForEnrollment,
  updateVideoProgress,
  updateEnrollmentProgress,
  updateCourseVideoProgress,
  getVideoProgress,
  getEnrollmentProgress,
  getCourseProgressForStudent,
  canStudentWatchVideo,
  canStudentWatchVideoByCourse,
  getCourseProgressSummary,
  unlockNextVideo,
};
