import { sendSuccess, sendError } from '../../utils/response.js';
import {
  createCourse,
  getCourses,
  getCourseById,
  getCourseBySlug,
  updateCourse,
  deleteCourse,
  getAdminCourses,
  getCourseContentForAdmin,
  getCourseContentPublic,
} from './course.service.js';
import logger from '../../utils/logger.js';

/**
 * Controller: Create a new course (Admin only)
 */
const createCourseHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;

    const course = await createCourse(req.body, adminId);

    sendSuccess(
      res,
      course,
      201,
      'Course created successfully'
    );
  } catch (error) {
    logger.error('Error in createCourseHandler:', error);

    if (error.message.includes('Category not found')) {
      sendError(res, 404, error.message, 'CATEGORY_NOT_FOUND');
    } else if (error.message.includes('inactive')) {
      sendError(res, 400, error.message, 'CATEGORY_INACTIVE');
    } else if (error.message.includes('validation')) {
      sendError(res, 400, error.message, 'VALIDATION_ERROR');
    } else {
      sendError(res, 500, 'Failed to create course', 'CREATE_COURSE_ERROR');
    }
  }
};

/**
 * Controller: Get all courses (Public endpoint - published courses only)
 */
const getCoursesHandler = async (req, res) => {
  try {
    const { page, limit, categoryId, categoryIds, level, search, sortBy, order } = req.query;

    const parsedCategoryIds = categoryIds
      ? categoryIds
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean)
      : [];

    const filters = {
      categoryId,
      categoryIds: parsedCategoryIds,
      level,
      search,
      sortBy,
      order,
    };

    const result = await getCourses(
      filters,
      parseInt(page, 10),
      parseInt(limit, 10)
    );

    sendSuccess(res, result, 200, 'Courses retrieved successfully');
  } catch (error) {
    logger.error('Error in getCoursesHandler:', error);
    sendError(res, 500, 'Failed to retrieve courses', 'GET_COURSES_ERROR');
  }
};

/**
 * Controller: Get single course by ID
 */
const getCourseByIdHandler = async (req, res) => {
  try {
    const { courseId } = req.params;

    const course = await getCourseById(courseId);

    sendSuccess(res, course, 200, 'Course retrieved successfully');
  } catch (error) {
    logger.error('Error in getCourseByIdHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, 'Course not found', 'COURSE_NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to retrieve course', 'GET_COURSE_ERROR');
    }
  }
};

/**
 * Controller: Get course by slug
 */
const getCourseBySlugHandler = async (req, res) => {
  try {
    const { slug } = req.params;

    const course = await getCourseBySlug(slug);

    sendSuccess(res, course, 200, 'Course retrieved successfully');
  } catch (error) {
    logger.error('Error in getCourseBySlugHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, 'Course not found', 'COURSE_NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to retrieve course', 'GET_COURSE_ERROR');
    }
  }
};

/**
 * Controller: Get admin's courses
 */
const getAdminCoursesHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;
    const { page, limit } = req.query;

    const result = await getAdminCourses(
      adminId,
      parseInt(page, 10),
      parseInt(limit, 10)
    );

    sendSuccess(res, result, 200, 'Admin courses retrieved successfully');
  } catch (error) {
    logger.error('Error in getAdminCoursesHandler:', error);
    sendError(res, 500, 'Failed to retrieve courses', 'GET_COURSES_ERROR');
  }
};

/**
 * Controller: Get admin course content (sections + videos)
 */
const getAdminCourseContentHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;
    const userRole = req.user.role;
    const { courseId } = req.params;

    const result = await getCourseContentForAdmin(courseId, adminId, userRole);

    sendSuccess(res, result, 200, 'Course content retrieved successfully');
  } catch (error) {
    logger.error('Error in getAdminCourseContentHandler:', error);

    if (error.message.includes('Category not found')) {
      sendError(res, 404, error.message, 'CATEGORY_NOT_FOUND');
    } else if (error.message.includes('inactive')) {
      sendError(res, 400, error.message, 'CATEGORY_INACTIVE');
    } else if (error.message.includes('not found')) {
      sendError(res, 404, 'Course not found', 'COURSE_NOT_FOUND');
    } else if (error.message.includes('permission')) {
      sendError(res, 403, 'Permission denied', 'FORBIDDEN');
    } else {
      sendError(res, 500, 'Failed to retrieve course content', 'GET_COURSE_CONTENT_ERROR');
    }
  }
};

/**
 * Controller: Get public course content (sections + videos)
 */
const getPublicCourseContentHandler = async (req, res) => {
  try {
    const { courseId } = req.params;

    const result = await getCourseContentPublic(courseId);

    sendSuccess(res, result, 200, 'Course content retrieved successfully');
  } catch (error) {
    logger.error('Error in getPublicCourseContentHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, 'Course not found', 'COURSE_NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to retrieve course content', 'GET_COURSE_CONTENT_ERROR');
    }
  }
};

/**
 * Controller: Update course (Admin only)
 */
const updateCourseHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;
    const userRole = req.user.role;
    const { courseId } = req.params;

    const course = await updateCourse(courseId, req.body, adminId, userRole);

    sendSuccess(res, course, 200, 'Course updated successfully');
  } catch (error) {
    logger.error('Error in updateCourseHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, 'Course not found', 'COURSE_NOT_FOUND');
    } else if (error.message.includes('permission')) {
      sendError(res, 403, 'Permission denied', 'FORBIDDEN');
    } else {
      sendError(res, 500, 'Failed to update course', 'UPDATE_COURSE_ERROR');
    }
  }
};

/**
 * Controller: Delete course (Admin only)
 */
const deleteCourseHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;
    const userRole = req.user.role;
    const { courseId } = req.params;

    const result = await deleteCourse(courseId, adminId, userRole);

    sendSuccess(res, result, 200, 'Course deleted successfully');
  } catch (error) {
    logger.error('Error in deleteCourseHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, 'Course not found', 'COURSE_NOT_FOUND');
    } else if (error.message.includes('permission')) {
      sendError(res, 403, 'Permission denied', 'FORBIDDEN');
    } else {
      sendError(res, 500, 'Failed to delete course', 'DELETE_COURSE_ERROR');
    }
  }
};

export {
  createCourseHandler,
  getCoursesHandler,
  getCourseByIdHandler,
  getCourseBySlugHandler,
  getAdminCoursesHandler,
  getAdminCourseContentHandler,
  getPublicCourseContentHandler,
  updateCourseHandler,
  deleteCourseHandler,
};
