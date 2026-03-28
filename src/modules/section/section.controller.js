import { sendSuccess, sendError } from '../../utils/response.js';
import {
  createSection,
  getSectionsByCourse,
  getPublicSectionsByCourse,
  updateSection,
  deleteSection,
} from './section.service.js';
import logger from '../../utils/logger.js';

const createSectionHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;
    const userRole = req.user.role;

    const section = await createSection(req.body, adminId, userRole);

    sendSuccess(res, section, 201, 'Section created successfully');
  } catch (error) {
    logger.error('Error in createSectionHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, error.message, 'NOT_FOUND');
    } else if (
      error.message.includes('Sequence number already exists') ||
      error.code === 11000
    ) {
      sendError(res, 409, 'Sequence number already exists in this course', 'SEQUENCE_CONFLICT');
    } else if (error.message.includes('permission')) {
      sendError(res, 403, error.message, 'FORBIDDEN');
    } else if (error.message.includes('validation')) {
      sendError(res, 400, error.message, 'VALIDATION_ERROR');
    } else {
      sendError(res, 500, 'Failed to create section', 'CREATE_SECTION_ERROR');
    }
  }
};

const getSectionsByCourseHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;
    const userRole = req.user.role;
    const { courseId } = req.params;

    const sections = await getSectionsByCourse(courseId, adminId, userRole);

    sendSuccess(res, { sections }, 200, 'Sections retrieved successfully');
  } catch (error) {
    logger.error('Error in getSectionsByCourseHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, error.message, 'NOT_FOUND');
    } else if (error.message.includes('permission')) {
      sendError(res, 403, error.message, 'FORBIDDEN');
    } else {
      sendError(res, 500, 'Failed to retrieve sections', 'GET_SECTIONS_ERROR');
    }
  }
};

const getPublicSectionsByCourseHandler = async (req, res) => {
  try {
    const { courseId } = req.params;

    const sections = await getPublicSectionsByCourse(courseId);

    sendSuccess(res, { sections }, 200, 'Sections retrieved successfully');
  } catch (error) {
    logger.error('Error in getPublicSectionsByCourseHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, error.message, 'NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to retrieve sections', 'GET_SECTIONS_ERROR');
    }
  }
};

const updateSectionHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;
    const userRole = req.user.role;
    const { sectionId } = req.params;

    const section = await updateSection(sectionId, req.body, adminId, userRole);

    sendSuccess(res, section, 200, 'Section updated successfully');
  } catch (error) {
    logger.error('Error in updateSectionHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, error.message, 'NOT_FOUND');
    } else if (error.message.includes('permission')) {
      sendError(res, 403, error.message, 'FORBIDDEN');
    } else {
      sendError(res, 500, 'Failed to update section', 'UPDATE_SECTION_ERROR');
    }
  }
};

const deleteSectionHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;
    const userRole = req.user.role;
    const { sectionId } = req.params;

    const result = await deleteSection(sectionId, adminId, userRole);

    sendSuccess(res, result, 200, 'Section deleted successfully');
  } catch (error) {
    logger.error('Error in deleteSectionHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, error.message, 'NOT_FOUND');
    } else if (error.message.includes('permission')) {
      sendError(res, 403, error.message, 'FORBIDDEN');
    } else if (error.message.includes('videos')) {
      sendError(res, 409, error.message, 'SECTION_NOT_EMPTY');
    } else {
      sendError(res, 500, 'Failed to delete section', 'DELETE_SECTION_ERROR');
    }
  }
};

export {
  createSectionHandler,
  getSectionsByCourseHandler,
  getPublicSectionsByCourseHandler,
  updateSectionHandler,
  deleteSectionHandler,
};
