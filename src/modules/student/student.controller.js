import { sendSuccess, sendError } from '../../utils/response.js';
import {
  getStudentDashboard,
  getLearningState,
  getCourseAccessState,
  getStudent360ForAdmin,
  getCourseStudentsForAdmin,
} from './student.service.js';
import logger from '../../utils/logger.js';

const getStudentDashboardHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const dashboard = await getStudentDashboard(studentId);

    sendSuccess(res, dashboard, 200, 'Student dashboard fetched successfully');
  } catch (error) {
    logger.error('Error in getStudentDashboardHandler:', error);
    sendError(res, 500, 'Failed to fetch student dashboard', 'STUDENT_DASHBOARD_ERROR');
  }
};

const getLearningStateHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { courseId } = req.params;

    const learningState = await getLearningState({ studentId, courseId });

    sendSuccess(res, learningState, 200, 'Learning state fetched successfully');
  } catch (error) {
    logger.error('Error in getLearningStateHandler:', error);

    if ((error.message || '').includes('ENROLLMENT_NOT_FOUND')) {
      return sendError(res, 404, 'Enrollment not found for this course', 'ENROLLMENT_NOT_FOUND');
    }

    return sendError(res, 500, 'Failed to fetch learning state', 'LEARNING_STATE_ERROR');
  }
};

const getCourseAccessStateHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { courseId } = req.params;

    const result = await getCourseAccessState({ studentId, courseId });

    sendSuccess(res, result, 200, 'Course access state fetched successfully');
  } catch (error) {
    logger.error('Error in getCourseAccessStateHandler:', error);

    if ((error.message || '').includes('COURSE_NOT_AVAILABLE')) {
      return sendError(res, 404, 'Course not found or unavailable', 'COURSE_NOT_AVAILABLE');
    }

    return sendError(res, 500, 'Failed to fetch course access state', 'COURSE_ACCESS_STATE_ERROR');
  }
};

const getStudent360Handler = async (req, res) => {
  try {
    const { studentId } = req.params;
    const result = await getStudent360ForAdmin(studentId);

    sendSuccess(res, result, 200, 'Student 360 fetched successfully');
  } catch (error) {
    logger.error('Error in getStudent360Handler:', error);

    if ((error.message || '').includes('STUDENT_NOT_FOUND')) {
      return sendError(res, 404, 'Student not found', 'STUDENT_NOT_FOUND');
    }

    return sendError(res, 500, 'Failed to fetch student 360', 'STUDENT_360_ERROR');
  }
};

const getCourseStudentsHandler = async (req, res) => {
  try {
    const { courseId } = req.params;

    const result = await getCourseStudentsForAdmin({
      courseId,
      status: req.query.status,
      progressMin: req.query.progressMin,
      progressMax: req.query.progressMax,
      fromDate: req.query.fromDate,
      toDate: req.query.toDate,
      page: req.query.page,
      limit: req.query.limit,
    });

    sendSuccess(res, result, 200, 'Course students fetched successfully');
  } catch (error) {
    logger.error('Error in getCourseStudentsHandler:', error);

    if ((error.message || '').includes('COURSE_NOT_FOUND')) {
      return sendError(res, 404, 'Course not found', 'COURSE_NOT_FOUND');
    }

    return sendError(res, 500, 'Failed to fetch course students', 'COURSE_STUDENTS_ERROR');
  }
};

export {
  getStudentDashboardHandler,
  getLearningStateHandler,
  getCourseAccessStateHandler,
  getStudent360Handler,
  getCourseStudentsHandler,
};
