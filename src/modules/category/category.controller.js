import { sendSuccess, sendError } from '../../utils/response.js';
import {
  createCategory,
  getCategoriesTree,
  getAllCategories,
  updateCategory,
  deleteCategory,
} from './category.service.js';
import {
  getCourses,
  getAdminCoursesByCategory,
} from '../course/course.service.js';
import logger from '../../utils/logger.js';

const createCategoryHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;

    const category = await createCategory(req.body, adminId);

    sendSuccess(res, category, 201, 'Category created successfully');
  } catch (error) {
    logger.error('Error in createCategoryHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, error.message, 'NOT_FOUND');
    } else if (
      error.message.includes('Sequence number already exists') ||
      error.code === 11000
    ) {
      sendError(res, 409, 'Sequence number already exists in this category level', 'SEQUENCE_CONFLICT');
    } else if (error.message.includes('validation')) {
      sendError(res, 400, error.message, 'VALIDATION_ERROR');
    } else {
      sendError(res, 500, 'Failed to create category', 'CREATE_CATEGORY_ERROR');
    }
  }
};

const getCategoriesTreeHandler = async (req, res) => {
  try {
    const categories = await getCategoriesTree();

    sendSuccess(res, { categories }, 200, 'Categories retrieved successfully');
  } catch (error) {
    logger.error('Error in getCategoriesTreeHandler:', error);
    sendError(res, 500, 'Failed to retrieve categories', 'GET_CATEGORIES_ERROR');
  }
};

const getAllCategoriesHandler = async (req, res) => {
  try {
    const categories = await getAllCategories();

    sendSuccess(res, { categories }, 200, 'Categories retrieved successfully');
  } catch (error) {
    logger.error('Error in getAllCategoriesHandler:', error);
    sendError(res, 500, 'Failed to retrieve categories', 'GET_CATEGORIES_ERROR');
  }
};

const updateCategoryHandler = async (req, res) => {
  try {
    const { categoryId } = req.params;

    const category = await updateCategory(categoryId, req.body);

    sendSuccess(res, category, 200, 'Category updated successfully');
  } catch (error) {
    logger.error('Error in updateCategoryHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, error.message, 'NOT_FOUND');
    } else if (
      error.message.includes('Sequence number already exists') ||
      error.code === 11000
    ) {
      sendError(res, 409, 'Sequence number already exists in this category level', 'SEQUENCE_CONFLICT');
    } else if (error.message.includes('subcategories') || error.message.includes('courses')) {
      sendError(res, 409, error.message, 'CATEGORY_NOT_EMPTY');
    } else {
      sendError(res, 500, 'Failed to update category', 'UPDATE_CATEGORY_ERROR');
    }
  }
};

const deleteCategoryHandler = async (req, res) => {
  try {
    const { categoryId } = req.params;

    const result = await deleteCategory(categoryId);

    sendSuccess(res, result, 200, 'Category deleted successfully');
  } catch (error) {
    logger.error('Error in deleteCategoryHandler:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, error.message, 'NOT_FOUND');
    } else if (error.message.includes('subcategories') || error.message.includes('courses')) {
      sendError(res, 409, error.message, 'CATEGORY_NOT_EMPTY');
    } else {
      sendError(res, 500, 'Failed to delete category', 'DELETE_CATEGORY_ERROR');
    }
  }
};

export {
  createCategoryHandler,
  getCategoriesTreeHandler,
  getAllCategoriesHandler,
  updateCategoryHandler,
  deleteCategoryHandler,
  getCoursesByCategoryHandler,
  getAdminCoursesByCategoryHandler,
};

const getCoursesByCategoryHandler = async (req, res) => {
  try {
    const { categoryId } = req.params;
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;

    const filters = {
      categoryId,
      search: req.query.search,
      level: req.query.level,
      sortBy: req.query.sortBy,
      order: req.query.order,
    };

    const result = await getCourses(filters, page, limit);

    sendSuccess(res, result, 200, 'Courses for category retrieved successfully');
  } catch (error) {
    logger.error('Error in getCoursesByCategoryHandler:', error);
    sendError(res, 500, 'Failed to retrieve courses for category', 'GET_CATEGORY_COURSES_ERROR');
  }
};

const getAdminCoursesByCategoryHandler = async (req, res) => {
  try {
    const { categoryId } = req.params;
    const adminId = req.user.userId;
    const userRole = req.user.role;
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;

    const parseBoolean = (value) => {
      if (value === 'true') return true;
      if (value === 'false') return false;
      return undefined;
    };

    const filters = {
      search: req.query.search,
      level: req.query.level,
      sortBy: req.query.sortBy,
      order: req.query.order,
      isPublished: parseBoolean(req.query.isPublished),
      isActive: parseBoolean(req.query.isActive),
    };

    const result = await getAdminCoursesByCategory(
      categoryId,
      adminId,
      userRole,
      filters,
      page,
      limit
    );

    sendSuccess(res, result, 200, 'Admin category courses retrieved successfully');
  } catch (error) {
    logger.error('Error in getAdminCoursesByCategoryHandler:', error);
    sendError(res, 500, 'Failed to retrieve admin category courses', 'GET_ADMIN_CATEGORY_COURSES_ERROR');
  }
};
