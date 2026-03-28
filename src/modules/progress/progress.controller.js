import { sendSuccess, sendError } from '../../utils/response.js';
import {
  updateVideoProgress,
  updateCourseVideoProgress,
  getVideoProgress,
  getEnrollmentProgress,
  getCourseProgressForStudent,
  canStudentWatchVideo,
  getCourseProgressSummary,
  canStudentWatchVideoByCourse,
} from './progress.service.js';

import { canStudentAccessCourse, getEnrollmentById } from '../enrollment/enrollment.service.js';
import logger from '../../utils/logger.js';

/**
 * Controller: Update video watch progress
 * Called from frontend as student watches video
 * Server validates all data to prevent manipulation
 */
const updateProgressHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const {
      enrollmentId,
      videoId,
      totalWatchTime,
      watchPercentage,
      runtimeDuration,
      deviceInfo,
      ipAddress,
    } = req.body;

    // Verify student owns this enrollment
    const enrollment = await getEnrollmentById(enrollmentId);

    if (enrollment.studentId._id.toString() !== studentId) {
      return sendError(res, 403, 'Permission denied', 'FORBIDDEN');
    }

    const hasAccess = await canStudentAccessCourse(
      studentId,
      enrollment.courseId._id.toString()
    );

    if (!hasAccess) {
      return sendError(res, 403, 'Enrollment is not active', 'ACCESS_DENIED');
    }

    // Verify student can watch this video
    const canWatch = await canStudentWatchVideo(enrollmentId, videoId);

    if (!canWatch) {
      return sendError(
        res,
        403,
        'You cannot access this video. Please complete previous videos first.',
        'ACCESS_DENIED'
      );
    }

    // Update progress with server-side validation
    const progress = await updateVideoProgress(
      enrollmentId,
      videoId,
      totalWatchTime,
      watchPercentage,
      runtimeDuration,
      deviceInfo,
      ipAddress
    );

    sendSuccess(res, progress, 200, 'Progress updated successfully');
  } catch (error) {
    logger.error('Error in updateProgressHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, 'Progress record not found', 'NOT_FOUND');
    } else if (error.message.includes('locked')) {
      sendError(res, 403, 'Video access locked', 'ACCESS_DENIED');
    } else if (error.message.includes('Invalid')) {
      sendError(res, 400, error.message, 'INVALID_DATA');
    } else if (error.message.includes('Suspicious')) {
      sendError(res, 400, 'Invalid watch data detected', 'INVALID_WATCH_DATA');
    } else {
      sendError(res, 500, 'Failed to update progress', 'UPDATE_PROGRESS_ERROR');
    }
  }
};

/**
 * Controller: Update progress by course (simplified API)
 */
const updateProgressByCourseHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { courseId, videoId, watchedSeconds, watchPercentage, runtimeDuration } = req.body;

    const progress = await updateCourseVideoProgress(
      studentId,
      courseId,
      videoId,
      watchedSeconds,
      watchPercentage,
      runtimeDuration
    );

    sendSuccess(res, progress, 200, 'Progress updated successfully');
  } catch (error) {
    logger.error('Error in updateProgressByCourseHandler:', error);

    if (error.message.includes('Enrollment not found')) {
      sendError(res, 404, 'Enrollment not found', 'ENROLLMENT_NOT_FOUND');
    } else if (error.message.includes('Video not found')) {
      sendError(res, 404, 'Video not found', 'VIDEO_NOT_FOUND');
    } else if (error.message.includes('locked')) {
      sendError(res, 403, 'Video access locked', 'ACCESS_DENIED');
    } else if (error.message.includes('Invalid watch time')) {
      sendError(res, 400, 'Invalid watch time data', 'INVALID_WATCH_DATA');
    } else {
      sendError(res, 500, 'Failed to update progress', 'UPDATE_PROGRESS_ERROR');
    }
  }
};

/**
 * Controller: Get course progress for student
 */
const getCourseProgressHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { courseId } = req.params;

    const result = await getCourseProgressForStudent(studentId, courseId);

    sendSuccess(res, result, 200, 'Course progress retrieved successfully');
  } catch (error) {
    logger.error('Error in getCourseProgressHandler:', error);

    if (error.message.includes('Enrollment not found')) {
      sendError(res, 404, 'Enrollment not found', 'ENROLLMENT_NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to retrieve progress', 'GET_PROGRESS_ERROR');
    }
  }
};

/**
 * Controller: Get video progress
 */
const getVideoProgressHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { enrollmentId, videoId } = req.params;

    const enrollment = await getEnrollmentById(enrollmentId);

    if (enrollment.studentId._id.toString() !== studentId) {
      return sendError(res, 403, 'Permission denied', 'FORBIDDEN');
    }

    const progress = await getVideoProgress(enrollmentId, videoId);

    sendSuccess(res, progress, 200, 'Video progress retrieved successfully');
  } catch (error) {
    logger.error('Error in getVideoProgressHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, 'Progress not found', 'NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to retrieve progress', 'GET_PROGRESS_ERROR');
    }
  }
};

/**
 * Controller: Get all progress for enrollment
 */
const getEnrollmentProgressHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { enrollmentId } = req.params;
    const { page, limit } = req.query;

    const enrollment = await getEnrollmentById(enrollmentId);

    if (enrollment.studentId._id.toString() !== studentId) {
      return sendError(res, 403, 'Permission denied', 'FORBIDDEN');
    }

    const result = await getEnrollmentProgress(
      enrollmentId,
      parseInt(page, 10),
      parseInt(limit, 10)
    );

    sendSuccess(res, result, 200, 'Enrollment progress retrieved successfully');
  } catch (error) {
    logger.error('Error in getEnrollmentProgressHandler:', error);
    sendError(res, 500, 'Failed to retrieve progress', 'GET_PROGRESS_ERROR');
  }
};

/**
 * Controller: Check video access
 */
const checkVideoAccessHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { enrollmentId, videoId } = req.params;

    const enrollment = await getEnrollmentById(enrollmentId);

    if (enrollment.studentId._id.toString() !== studentId) {
      return sendError(res, 403, 'Permission denied', 'FORBIDDEN');
    }

    const canWatch = await canStudentWatchVideo(enrollmentId, videoId);

    sendSuccess(res, { canAccess: canWatch }, 200, 'Video access verified');
  } catch (error) {
    logger.error('Error in checkVideoAccessHandler:', error);
    sendError(res, 500, 'Failed to check access', 'ACCESS_CHECK_ERROR');
  }
};

const checkVideoAccessByCourseHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { courseId, videoId } = req.params;

    const canWatch = await canStudentWatchVideoByCourse(studentId, courseId, videoId);

    if (!canWatch) {
      return sendSuccess(res, { canAccess: false }, 200, 'Video access verified');
    }

    return sendSuccess(res, { canAccess: true }, 200, 'Video access verified');
  } catch (error) {
    logger.error('Error in checkVideoAccessByCourseHandler:', error);
    return sendError(res, 500, 'Failed to check access', 'ACCESS_CHECK_ERROR');
  }
};

/**
 * Controller: Get course progress summary (Admin only)
 */
const getCourseProgressSummaryHandler = async (req, res) => {
  try {
    const { courseId } = req.params;

    const summary = await getCourseProgressSummary(courseId);

    sendSuccess(res, summary, 200, 'Course progress summary retrieved successfully');
  } catch (error) {
    logger.error('Error in getCourseProgressSummaryHandler:', error);
    sendError(res, 500, 'Failed to retrieve summary', 'GET_SUMMARY_ERROR');
  }
};

export {
  updateProgressHandler,
  updateProgressByCourseHandler,
  getVideoProgressHandler,
  getEnrollmentProgressHandler,
  getCourseProgressHandler,
  checkVideoAccessHandler,
  checkVideoAccessByCourseHandler,
  getCourseProgressSummaryHandler,
};