import { sendSuccess, sendError } from '../../utils/response.js';
import { getAdminOverview } from './admin.service.js';
import { getAdminCoursesFiltered } from '../course/course.service.js';
import logger from '../../utils/logger.js';
import User from '../user/user.schema.js';
import Role from '../role/role.model.js';
import PERMISSIONS from '../role/permission.constants.js';

const SUB_ADMIN_ALLOWED_ROLES = new Set(['ACCOUNTANT', 'COURSE_ADMIN', 'SUPPORT']);

const getAdminOverviewHandler = async (req, res) => {
  try {
    const overview = await getAdminOverview();

    sendSuccess(res, overview, 200, 'Admin overview retrieved successfully');
  } catch (error) {
    logger.error('Error in getAdminOverviewHandler:', error);
    sendError(res, 500, 'Failed to retrieve overview', 'GET_OVERVIEW_ERROR');
  }
};

const getAdminCoursesHandler = async (req, res) => {
  try {
    const adminId = req.user.userId;
    const {
      page,
      limit,
      categoryId,
      isPublished,
      isActive,
      search,
      sortBy,
      order,
    } = req.query;

    const filters = {
      categoryId,
      search,
      sortBy,
      order,
    };

    if (isPublished !== undefined) {
      filters.isPublished = isPublished === 'true';
    }

    if (isActive !== undefined) {
      filters.isActive = isActive === 'true';
    }

    const result = await getAdminCoursesFiltered(
      adminId,
      filters,
      parseInt(page, 10),
      parseInt(limit, 10)
    );

    sendSuccess(res, result, 200, 'Admin courses retrieved successfully');
  } catch (error) {
    logger.error('Error in getAdminCoursesHandler:', error);
    sendError(res, 500, 'Failed to retrieve courses', 'GET_ADMIN_COURSES_ERROR');
  }
};

/**
 * Create a new admin user (sub-admin)
 */
const createAdminHandler = async (req, res) => {
  try {
    const creator = req.user;
    const { name, email, mobile, role } = req.body;

    if (!mobile || !role) {
      return sendError(res, 400, 'Missing required fields: mobile + role', 'INVALID_INPUT');
    }

    let roleDoc = null;
    if (/^[0-9a-fA-F]{24}$/.test(role)) {
      roleDoc = await Role.findById(role);
    } else {
      roleDoc = await Role.findOne({ name: role.toUpperCase() });
    }

    if (!roleDoc) {
      return sendError(res, 400, 'Role not found', 'ROLE_NOT_FOUND');
    }

    if (!SUB_ADMIN_ALLOWED_ROLES.has(roleDoc.name)) {
      return sendError(
        res,
        400,
        'Invalid role for sub-admin. Allowed roles: ACCOUNTANT, COURSE_ADMIN, SUPPORT',
        'INVALID_SUB_ADMIN_ROLE'
      );
    }

    if (creator?.role?.name !== 'SUPER_ADMIN') {
      return sendError(res, 403, 'Only SUPER_ADMIN can assign roles', 'FORBIDDEN');
    }

    const existing = await User.findOne({ mobile });
    if (existing) {
      return sendError(res, 409, 'User already exists', 'USER_EXISTS');
    }

    if (email) {
      const existingEmailUser = await User.findOne({ email: email.toLowerCase() });
      if (existingEmailUser) {
        return sendError(res, 409, 'Email already used by another account', 'EMAIL_EXISTS');
      }
    }

    const newUser = await User.create({
      name: name || undefined,
      email: email ? email.toLowerCase() : undefined,
      mobile,
      role: roleDoc._id,
      createdBy: creator.userId,
      isVerified: false,
      isActive: true,
    });

    const responseUser = await User.findById(newUser._id).select('-otpHash -otpAttempts -otpCreatedAt -otpLockedUntil');

    sendSuccess(res, responseUser, 201, 'Admin created successfully');
  } catch (error) {
    logger.error('Error in createAdminHandler:', error);
    sendError(res, 500, 'Failed to create admin', 'CREATE_ADMIN_ERROR');
  }
};

/**
 * List all admins
 */
const listAdminsHandler = async (req, res) => {
  try {
    const studentRole = await Role.findOne({ name: 'STUDENT' }).select('_id');

    const adminsQuery = studentRole
      ? { role: { $nin: [null, studentRole._id] } }
      : { role: { $ne: null } };

    const admins = await User.find(adminsQuery)
      .populate('role', 'name permissions')
      .select('-otpHash -otpAttempts -otpCreatedAt -otpLockedUntil');

    sendSuccess(res, admins, 200, 'Admins retrieved successfully');
  } catch (error) {
    logger.error('Error in listAdminsHandler:', error);
    sendError(res, 500, 'Failed to list admins', 'LIST_ADMINS_ERROR');
  }
};

/**
 * List all students
 */
const listStudentsHandler = async (req, res) => {
  try {
    const studentRole = await Role.findOne({ name: 'STUDENT' }).select('_id');

    if (!studentRole) {
      return sendSuccess(res, [], 200, 'Students retrieved successfully');
    }

    const students = await User.find({ role: studentRole._id })
      .populate('role', 'name permissions')
      .select('-otpHash -otpAttempts -otpCreatedAt -otpLockedUntil');

    sendSuccess(res, students, 200, 'Students retrieved successfully');
  } catch (error) {
    logger.error('Error in listStudentsHandler:', error);
    sendError(res, 500, 'Failed to list students', 'LIST_STUDENTS_ERROR');
  }
};

/**
 * Disable an admin (soft-delete)
 */
const disableAdminHandler = async (req, res) => {
  try {
    const actor = req.user;
    const targetId = req.params.id;

    if (!targetId) {
      return sendError(res, 400, 'Target admin id is required', 'INVALID_INPUT');
    }

    if (actor.userId.toString() === targetId.toString()) {
      return sendError(res, 400, 'Cannot disable your own account', 'SELF_DISABLE_FORBIDDEN');
    }

    const target = await User.findById(targetId).populate('role');
    if (!target) {
      return sendError(res, 404, 'Admin not found', 'ADMIN_NOT_FOUND');
    }

    // Prevent disabling SUPER_ADMIN
    if (target.role && target.role.name === 'SUPER_ADMIN') {
      return sendError(res, 403, 'Cannot disable SUPER_ADMIN account', 'FORBIDDEN');
    }

    target.isActive = false;
    target.deactivatedAt = new Date();
    target.deactivationReason = req.body.reason || 'Disabled by admin';

    await target.save();

    sendSuccess(res, { id: target._id }, 200, 'Admin disabled successfully');
  } catch (error) {
    logger.error('Error in disableAdminHandler:', error);
    sendError(res, 500, 'Failed to disable admin', 'DISABLE_ADMIN_ERROR');
  }
};

export {
  getAdminOverviewHandler,
  getAdminCoursesHandler,
  createAdminHandler,
  listAdminsHandler,
  listStudentsHandler,
  disableAdminHandler,
};
