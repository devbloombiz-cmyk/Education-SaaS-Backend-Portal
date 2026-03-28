import { sendSuccess, sendError } from '../../utils/response.js';
import {
  enrollStudent,
  getStudentEnrollments,
  getCourseEnrollments,
  getEnrollmentById,
  updateEnrollmentStatus,
  canStudentAccessCourse,
  getEnrollmentByStudentAndCourse,
} from './enrollment.service.js';
import { initializeProgressForEnrollment } from '../progress/progress.service.js';
import { incrementEnrollmentCount } from '../course/course.service.js';
import logger from '../../utils/logger.js';

/**
 * Controller: Enroll student in course (Protected - Called after payment verification)
 * In Phase 3 (Payment), this will be called from payment controller
 */
const enrollStudentHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { courseId, razorpayPaymentId, razorpayOrderId } = req.body;

    // Check if student can enroll (not already enrolled)
    const existing = await getEnrollmentByStudentAndCourse(studentId, courseId);

    if (existing) {
      return sendError(res, 409, 'Already enrolled in this course', 'ALREADY_ENROLLED');
    }

    // Enroll student
    const enrollment = await enrollStudent(
      studentId,
      courseId,
      razorpayPaymentId,
      razorpayOrderId
    );

    // Initialize progress tracking
    await initializeProgressForEnrollment(enrollment._id);

    // Increment course enrollment count
    await incrementEnrollmentCount(courseId);

    logger.info(`Student ${studentId} enrolled in course ${courseId}`);

    sendSuccess(res, enrollment, 201, 'Successfully enrolled in course');
  } catch (error) {
    logger.error('Error in enrollStudentHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, error.message, 'NOT_FOUND');
    } else if (error.message.includes('already enrolled')) {
      sendError(res, 409, error.message, 'ALREADY_ENROLLED');
    } else {
      sendError(res, 500, 'Enrollment failed', 'ENROLLMENT_ERROR');
    }
  }
};

/**
 * Controller: Get student's enrollments
 */
const getStudentEnrollmentsHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { page, limit, status } = req.query;

    const result = await getStudentEnrollments(
      studentId,
      parseInt(page, 10),
      parseInt(limit, 10),
      status
    );

    sendSuccess(res, result, 200, 'Enrollments retrieved successfully');
  } catch (error) {
    logger.error('Error in getStudentEnrollmentsHandler:', error);
    sendError(res, 500, 'Failed to retrieve enrollments', 'GET_ENROLLMENTS_ERROR');
  }
};

/**
 * Controller: Get course enrollments (Admin only)
 */
const getCourseEnrollmentsHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;
    const userRole = req.user.role;
    const { courseId } = req.params;
    const { page, limit } = req.query;

    const result = await getCourseEnrollments(
      courseId,
      parseInt(page, 10),
      parseInt(limit, 10),
      adminId,
      userRole
    );

    sendSuccess(res, result, 200, 'Course enrollments retrieved successfully');
  } catch (error) {
    logger.error('Error in getCourseEnrollmentsHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, 'Course not found', 'COURSE_NOT_FOUND');
    } else if (error.message.includes('permission')) {
      sendError(res, 403, 'Permission denied', 'FORBIDDEN');
    } else {
      sendError(res, 500, 'Failed to retrieve enrollments', 'GET_ENROLLMENTS_ERROR');
    }
  }
};

/**
 * Controller: Get enrollment by ID
 */
const getEnrollmentByIdHandler = async (req, res) => {
  try {
    const { enrollmentId } = req.params;
    const studentId = req.user.userId;

    const enrollment = await getEnrollmentById(enrollmentId);

    // Check authorization
    if (enrollment.studentId._id.toString() !== studentId) {
      return sendError(res, 403, 'Permission denied', 'FORBIDDEN');
    }

    sendSuccess(res, enrollment, 200, 'Enrollment retrieved successfully');
  } catch (error) {
    logger.error('Error in getEnrollmentByIdHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, 'Enrollment not found', 'ENROLLMENT_NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to retrieve enrollment', 'GET_ENROLLMENT_ERROR');
    }
  }
};

/**
 * Controller: Check course access
 */
const checkCourseAccessHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { courseId } = req.params;

    const hasAccess = await canStudentAccessCourse(studentId, courseId);

    sendSuccess(res, { hasAccess }, 200, 'Access check completed');
  } catch (error) {
    logger.error('Error in checkCourseAccessHandler:', error);
    sendError(res, 500, 'Failed to check access', 'ACCESS_CHECK_ERROR');
  }
};

/**
 * Controller: Update enrollment status
 */
const updateEnrollmentStatusHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { enrollmentId } = req.params;
    const { status } = req.body;

    const enrollment = await updateEnrollmentStatus(enrollmentId, status, studentId);

    sendSuccess(res, enrollment, 200, 'Enrollment status updated successfully');
  } catch (error) {
    logger.error('Error in updateEnrollmentStatusHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, 'Enrollment not found', 'ENROLLMENT_NOT_FOUND');
    } else if (error.message.includes('permission')) {
      sendError(res, 403, 'Permission denied', 'FORBIDDEN');
    } else {
      sendError(res, 500, 'Failed to update enrollment', 'UPDATE_ENROLLMENT_ERROR');
    }
  }
};

export {
  enrollStudentHandler,
  getStudentEnrollmentsHandler,
  getCourseEnrollmentsHandler,
  getEnrollmentByIdHandler,
  checkCourseAccessHandler,
  updateEnrollmentStatusHandler,
};