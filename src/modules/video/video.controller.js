import { sendSuccess, sendError } from '../../utils/response.js';
import {
  createVideo,
  getVideosByCourse,
  getVideoById,
  updateVideo,
  deleteVideo,
  getDemoVideos,
  getVideoPlaybackToken,
} from './video.service.js';
import logger from '../../utils/logger.js';
import vimeoService from '../../services/vimeoService.js';
import fs from 'fs';
import Video from './video.schema.js';
import { shiftSequenceOnInsert } from '../../utils/sequenceManager.js';

/**
 * Handler: Upload video file (Admin) — uploads to Vimeo then creates Video record
 */
const uploadVideoFileHandler = async (req, res) => {
  const tempFilePath = req.file?.path;
  try {
    if (!req.file) return sendError(res, 400, 'No file uploaded', 'NO_FILE');

    const adminId = req.user?.userId;
    const userRole = req.user?.role;
    const { title, sectionId, courseId } = req.body;
    const isDemoFlag = String(req.body.isDemo).toLowerCase() === 'true';

    // 1) Upload to Vimeo via service
    const { videoId: providerVideoId, videoData } = await vimeoService.uploadVideo(req.file.path, {
      title,
      description: req.body.description || '',
    });

    // 2) Build payload for createVideo service (or update if videoId provided)
    // Duration must come from Vimeo metadata to prevent admin-entry mismatch.
    const finalDuration = Math.round(Number(videoData?.duration) || 0);

    if (!(finalDuration > 0)) {
      logger.warn('Unable to resolve Vimeo duration after upload', {
        providerVideoId,
      });
      return sendError(
        res,
        422,
        'Unable to read uploaded video duration from Vimeo. Please retry after processing completes.',
        'VIDEO_DURATION_UNAVAILABLE'
      );
    }

    // Normalize sequenceNumber and avoid duplicate key by shifting existing videos within the course
    let seq = parseInt(req.body.sequenceNumber, 10);
    if (!seq || seq < 1) {
      const count = await Video.countDocuments({ courseId });
      seq = count + 1;
    } else {
      // shift existing videos in the same course at or after seq to make room
      if (courseId) {
        await shiftSequenceOnInsert(Video, { courseId }, seq);
      }
    }

    const payload = {
      title,
      description: req.body.description || '',
      courseId,
      sectionId,
      provider: 'VIMEO',
      providerVideoId,
      duration: finalDuration,
      isDemo: isDemoFlag,
      sequenceNumber: seq,
      requiresEnrollment: req.body.requiresEnrollment !== 'false',
      isPublished: req.body.isPublished !== 'false',
      originalFilename: req.file?.originalname || null,
    };

    // If frontend sent a videoId, treat this as an update of existing video rather than creating a new one
    if (req.body.videoId) {
      const existing = await Video.findById(req.body.videoId).lean();
      if (!existing) {
        return sendError(res, 404, 'Video to update not found', 'VIDEO_NOT_FOUND');
      }

      // If sequenceNumber provided and different, shift others in target course (exclude current)
      const newSeq = parseInt(req.body.sequenceNumber, 10) || existing.sequenceNumber;
      if (newSeq !== existing.sequenceNumber) {
        await Video.updateMany(
          { courseId: existing.courseId, sequenceNumber: { $gte: newSeq }, _id: { $ne: existing._id } },
          { $inc: { sequenceNumber: 1 } }
        );
      }

      // Build update payload merging with existing fields
      const updatePayload = {
        ...existing,
        ...payload,
        sequenceNumber: newSeq,
        originalFilename: req.file?.originalname || existing.originalFilename || null,
      };

      const updated = await updateVideo(req.body.videoId, updatePayload, adminId, userRole);

      // Attempt to remove old provider video asynchronously (best-effort)
      (async () => {
        try {
          if (existing.provider === 'VIMEO' && existing.providerVideoId && existing.providerVideoId !== providerVideoId) {
            await vimeoService.deleteVideo(existing.providerVideoId);
          }
        } catch (e) {
          logger.warn('Failed to delete old provider video after replacement', { err: e });
        }
      })();

      return sendSuccess(res, updated, 200, 'Video file replaced and video updated successfully');
    }
    const video = await createVideo(payload, adminId, userRole);

    return sendSuccess(res, video, 201, 'Video uploaded and created successfully');
  } catch (error) {
    logger.error('Error in uploadVideoFileHandler:', error);

    if (
      error?.code === 11000 &&
      String(error?.message || '').includes('courseId_1_sequenceNumber_1')
    ) {
      return sendError(
        res,
        409,
        'Database video sequence index conflict detected. Run `npm run fix:video-indexes` and retry upload.',
        'VIDEO_SEQUENCE_INDEX_CONFLICT'
      );
    }

    return sendError(res, 500, 'Failed to upload video file', 'UPLOAD_ERROR');
  } finally {
    // Always attempt temp-file cleanup so tmp/uploads does not grow indefinitely.
    if (tempFilePath) {
      try {
        fs.unlinkSync(tempFilePath);
      } catch (cleanupError) {
        // ignore missing/locked file cleanup errors
      }
    }
  }
};

/**
 * Controller: Create a new video (Admin only)
 */
const createVideoHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;
    const userRole = req.user.role;

    // Normalize boolean and sequence inputs
    const body = { ...req.body };
    body.isDemo = String(body.isDemo).toLowerCase() === 'true';
    body.sequenceNumber = parseInt(body.sequenceNumber, 10) || undefined;

    // If sequenceNumber specified, shift conflicts within course.
    if (body.sequenceNumber && body.courseId) {
      const seq = body.sequenceNumber;
      await shiftSequenceOnInsert(Video, { courseId: body.courseId }, seq);
    }

    const video = await createVideo(body, adminId, userRole);

    sendSuccess(res, video, 201, 'Video created successfully');
  } catch (error) {
    logger.error('Error in createVideoHandler:', error);

    if (error.message.includes('permission')) {
      sendError(res, 403, error.message, 'FORBIDDEN');
    } else if (error.message.includes('not found')) {
      sendError(res, 404, error.message, 'NOT_FOUND');
    } else if (
      error?.code === 11000 &&
      String(error?.message || '').includes('courseId_1_sequenceNumber_1')
    ) {
      sendError(
        res,
        409,
        'Database index conflict detected. Run `npm run fix:video-indexes` and retry.',
        'VIDEO_SEQUENCE_INDEX_CONFLICT'
      );
    } else if (error.message.includes('validation')) {
      sendError(res, 400, error.message, 'VALIDATION_ERROR');
    } else {
      sendError(res, 500, 'Failed to create video', 'CREATE_VIDEO_ERROR');
    }
  }
};

/**
 * Controller: Get all videos for a course
 */
const getVideosByCourseHandler = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { page, limit, demoOnly } = req.query;

    const result = await getVideosByCourse(
      courseId,
      parseInt(page, 10),
      parseInt(limit, 10),
      demoOnly === 'true'
    );

    sendSuccess(res, result, 200, 'Videos retrieved successfully');
  } catch (error) {
    logger.error('Error in getVideosByCourseHandler:', error);
    sendError(res, 500, 'Failed to retrieve videos', 'GET_VIDEOS_ERROR');
  }
};

/**
 * Controller: Get single video by ID
 */
const getVideoByIdHandler = async (req, res) => {
  try {
    const { videoId } = req.params;

    const video = await getVideoById(videoId);

    sendSuccess(res, video, 200, 'Video retrieved successfully');
  } catch (error) {
    logger.error('Error in getVideoByIdHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, 'Video not found', 'VIDEO_NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to retrieve video', 'GET_VIDEO_ERROR');
    }
  }
};

/**
 * Controller: Get demo videos for a course
 */
const getDemoVideosHandler = async (req, res) => {
  try {
    const { courseId } = req.params;

    const videos = await getDemoVideos(courseId);

    sendSuccess(res, { videos }, 200, 'Demo videos retrieved successfully');
  } catch (error) {
    logger.error('Error in getDemoVideosHandler:', error);
    sendError(res, 500, 'Failed to retrieve demo videos', 'GET_VIDEOS_ERROR');
  }
};

/**
 * Controller: Update video (Admin only)
 */
const updateVideoHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;
    const userRole = req.user.role;
    const { videoId } = req.params;

    const video = await updateVideo(videoId, req.body, adminId, userRole);

    sendSuccess(res, video, 200, 'Video updated successfully');
  } catch (error) {
    logger.error('Error in updateVideoHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, 'Video not found', 'VIDEO_NOT_FOUND');
    } else if (error.message.includes('permission')) {
      sendError(res, 403, 'Permission denied', 'FORBIDDEN');
    } else {
      sendError(res, 500, 'Failed to update video', 'UPDATE_VIDEO_ERROR');
    }
  }
};

/**
 * Controller: Delete video (Admin only)
 */
const deleteVideoHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;
    const userRole = req.user.role;
    const { videoId } = req.params;
    // fetch video details first to resequence after delete
    const videoDoc = await getVideoById(videoId);
    const result = await deleteVideo(videoId, adminId, userRole);

    // Resequence remaining videos in the same course to keep global sequence contiguous.
    try {
      if (videoDoc.courseId) {
        const courseVideos = await Video.find({ courseId: videoDoc.courseId }).sort({ sequenceNumber: 1 }).lean();
        for (let i = 0; i < courseVideos.length; i++) {
          const v = courseVideos[i];
          const desired = i + 1;
          if (v.sequenceNumber !== desired) {
            await Video.findByIdAndUpdate(v._id, { sequenceNumber: desired });
          }
        }
      }
    } catch (err) {
      logger.warn('Resequencing after delete failed', { err });
    }

    sendSuccess(res, result, 200, 'Video deleted successfully');
  } catch (error) {
    logger.error('Error in deleteVideoHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, 'Video not found', 'VIDEO_NOT_FOUND');
    } else if (error.message.includes('permission')) {
      sendError(res, 403, 'Permission denied', 'FORBIDDEN');
    } else {
      sendError(res, 500, 'Failed to delete video', 'DELETE_VIDEO_ERROR');
    }
  }
};

const getPlaybackTokenHandler = async (req, res) => {
  try {
    const { videoId } = req.params;
    const userId = req.user.userId;
    const userRole = req.user.role;

    const result = await getVideoPlaybackToken({
      videoId,
      requesterUserId: userId,
      requesterRole: userRole,
    });

    sendSuccess(res, result, 200, 'Playback token generated successfully');
  } catch (error) {
    logger.error('Error in getPlaybackTokenHandler:', error);

    if ((error.message || '').includes('VIDEO_NOT_FOUND')) {
      return sendError(res, 404, 'Video not found', 'VIDEO_NOT_FOUND');
    }

    if ((error.message || '').includes('ACCESS_DENIED')) {
      return sendError(res, 403, 'Access denied for this video', 'ACCESS_DENIED');
    }

    return sendError(res, 500, 'Failed to generate playback token', 'PLAYBACK_TOKEN_ERROR');
  }
};

export {
  uploadVideoFileHandler,
  createVideoHandler,
  getVideosByCourseHandler,
  getVideoByIdHandler,
  getDemoVideosHandler,
  updateVideoHandler,
  deleteVideoHandler,
  getPlaybackTokenHandler,
};
