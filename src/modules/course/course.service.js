import Course from './course.schema.js';
import User from '../user/user.schema.js';
import Category from '../category/category.schema.js';
import Section from '../section/section.schema.js';
import Video from '../video/video.schema.js';
import PERMISSIONS from '../role/permission.constants.js';
import logger from '../../utils/logger.js';

/**
 * Service: Create a new course (Admin only)
 */
const createCourse = async (courseData, adminId) => {
  try {
    const category = await Category.findById(courseData.categoryId);

    if (!category || !category.isActive) {
      throw new Error('Category not found or inactive');
    }

    const course = new Course({
      ...courseData,
      createdBy: adminId,
    });

    await course.save();

    logger.info(`Course created: ${course._id} by admin ${adminId}`, {
      title: course.title,
    });

    return course;
  } catch (error) {
    logger.error('Error creating course:', error);
    throw error;
  }
};

/**
 * Service: Get all courses with filters and pagination
 */
const getCourses = async (filters = {}, page = 1, limit = 10) => {
  try {
    const skip = (page - 1) * limit;

    // Build query
    const query = { isPublished: true, isActive: true };

    if (filters.categoryId || (Array.isArray(filters.categoryIds) && filters.categoryIds.length > 0)) {
      const inputCategoryIds = [
        ...(filters.categoryId ? [filters.categoryId] : []),
        ...(Array.isArray(filters.categoryIds) ? filters.categoryIds : []),
      ];

      const categoryIdSet = new Set(inputCategoryIds.map((value) => String(value)));

      const children = await Category.find({ parentId: { $in: Array.from(categoryIdSet) } })
        .select('_id')
        .lean();

      children.forEach((child) => categoryIdSet.add(String(child._id)));

      query.categoryId = { $in: Array.from(categoryIdSet) };
    }

    if (filters.level) {
      query.level = filters.level;
    }

    if (filters.search) {
      query.$or = [
        { title: { $regex: filters.search, $options: 'i' } },
        { description: { $regex: filters.search, $options: 'i' } },
      ];
    }

    // Determine sort
    const sortOptions = {};
    if (filters.sortBy === 'totalEnrollments') {
      sortOptions.totalEnrollments = filters.order === 'desc' ? -1 : 1;
    } else if (filters.sortBy === 'price') {
      sortOptions.price = filters.order === 'desc' ? -1 : 1;
    } else if (filters.sortBy === 'averageRating') {
      sortOptions.averageRating = filters.order === 'desc' ? -1 : 1;
    } else if (filters.sortBy === 'title') {
      sortOptions.title = filters.order === 'desc' ? -1 : 1;
    } else {
      sortOptions.createdAt = filters.order === 'desc' ? -1 : 1;
    }

    const courses = await Course.find(query)
      .sort(sortOptions)
      .skip(skip)
      .limit(limit)
      .populate('createdBy', 'name email')
      .populate('categoryId', 'name slug parentId')
      .lean();

    const total = await Course.countDocuments(query);

    return {
      courses,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasMore: skip + courses.length < total,
        nextPage: skip + courses.length < total ? page + 1 : null,
      },
    };
  } catch (error) {
    logger.error('Error fetching courses:', error);
    throw error;
  }
};

/**
 * Service: Get single course by ID
 */
const getCourseById = async (courseId) => {
  try {
    const course = await Course.findById(courseId)
      .populate('createdBy', 'name email')
      .populate('enrolledStudents', 'name email')
      .populate('categoryId', 'name slug parentId');

    if (!course) {
      throw new Error('Course not found');
    }

    return course;
  } catch (error) {
    logger.error('Error fetching course:', error);
    throw error;
  }
};

/**
 * Service: Get course by slug
 */
const getCourseBySlug = async (slug) => {
  try {
    const course = await Course.findOne({ slug, isPublished: true })
      .populate('createdBy', 'name email')
      .populate('categoryId', 'name slug parentId');

    if (!course) {
      throw new Error('Course not found');
    }

    return course;
  } catch (error) {
    logger.error('Error fetching course by slug:', error);
    throw error;
  }
};

/**
 * Service: Update course (Admin only)
 */
const updateCourse = async (courseId, updateData, adminId, userRole) => {
  try {
    const course = await Course.findById(courseId);

    if (!course) {
      throw new Error('Course not found');
    }

    // Check authorization (owner OR SUPER_ADMIN OR permission)
    const userPermissions = Array.isArray(userRole?.permissions) ? userRole.permissions : [];
    const userRoleName = typeof userRole === 'string' ? userRole : userRole?.name;

    const canManageCourse =
      course.createdBy.toString() === adminId ||
      userRoleName === 'SUPER_ADMIN' ||
      userPermissions.includes('MANAGE_COURSES');

    if (!canManageCourse) {
      throw new Error('You do not have permission to update this course');
    }

    if (updateData.categoryId) {
      const category = await Category.findById(updateData.categoryId);

      if (!category || !category.isActive) {
        throw new Error('Category not found or inactive');
      }
    }

    // Update fields
    Object.assign(course, updateData);
    await course.save();

    logger.info(`Course updated: ${courseId}`, { updateData });

    return course;
  } catch (error) {
    logger.error('Error updating course:', error);
    throw error;
  }
};

/**
 * Service: Delete course (Admin only)
 */
const deleteCourse = async (courseId, adminId, userRole) => {
  try {
    const course = await Course.findById(courseId);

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
      throw new Error('You do not have permission to delete this course');
    }

    await Course.findByIdAndDelete(courseId);

    logger.info(`Course deleted: ${courseId}`);

    return { message: 'Course deleted successfully' };
  } catch (error) {
    logger.error('Error deleting course:', error);
    throw error;
  }
};

/**
 * Service: Get admin's courses
 */
const getAdminCourses = async (adminId, page = 1, limit = 10) => {
  try {
    const skip = (page - 1) * limit;

    const courses = await Course.find({ createdBy: adminId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('categoryId', 'name slug parentId')
      .lean();

    const total = await Course.countDocuments({ createdBy: adminId });

    return {
      courses,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    logger.error('Error fetching admin courses:', error);
    throw error;
  }
};

/**
 * Service: Get admin courses with filters
 */
const getAdminCoursesFiltered = async (adminId, filters = {}, page = 1, limit = 10) => {
  try {
    const skip = (page - 1) * limit;
    const query = { createdBy: adminId };

    if (filters.categoryId) {
      const children = await Category.find({ parentId: filters.categoryId })
        .select('_id')
        .lean();
      const categoryIds = [
        filters.categoryId,
        ...children.map((child) => child._id),
      ];

      query.categoryId = { $in: categoryIds };
    }

    if (typeof filters.isPublished === 'boolean') {
      query.isPublished = filters.isPublished;
    }

    if (typeof filters.isActive === 'boolean') {
      query.isActive = filters.isActive;
    }

    if (filters.search) {
      query.$or = [
        { title: { $regex: filters.search, $options: 'i' } },
        { description: { $regex: filters.search, $options: 'i' } },
      ];
    }

    const sortOptions = {};
    if (filters.sortBy === 'totalEnrollments') {
      sortOptions.totalEnrollments = filters.order === 'asc' ? 1 : -1;
    } else if (filters.sortBy === 'price') {
      sortOptions.price = filters.order === 'asc' ? 1 : -1;
    } else if (filters.sortBy === 'averageRating') {
      sortOptions.averageRating = filters.order === 'asc' ? 1 : -1;
    } else {
      sortOptions.createdAt = filters.order === 'asc' ? 1 : -1;
    }

    const courses = await Course.find(query)
      .sort(sortOptions)
      .skip(skip)
      .limit(limit)
      .populate('categoryId', 'name slug parentId')
      .lean();

    const total = await Course.countDocuments(query);

    return {
      courses,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    logger.error('Error fetching admin courses with filters:', error);
    throw error;
  }
};

/**
 * Service: Get category courses for admin (published + unpublished)
 */
const getAdminCoursesByCategory = async (
  categoryId,
  adminId,
  userRole,
  filters = {},
  page = 1,
  limit = 10
) => {
  try {
    const skip = (page - 1) * limit;

    const children = await Category.find({ parentId: categoryId })
      .select('_id')
      .lean();

    const categoryIds = [
      categoryId,
      ...children.map((child) => child._id),
    ];

    const query = { categoryId: { $in: categoryIds } };

    const userPermissions = Array.isArray(userRole?.permissions) ? userRole.permissions : [];
    const userRoleName = (typeof userRole === 'string' ? userRole : userRole?.name || '').toUpperCase();

    const canManageAllCourses =
      userRoleName === 'SUPER_ADMIN' ||
      userPermissions.includes(PERMISSIONS.MANAGE_COURSES);

    if (!canManageAllCourses) {
      query.createdBy = adminId;
    }

    if (typeof filters.isPublished === 'boolean') {
      query.isPublished = filters.isPublished;
    }

    if (typeof filters.isActive === 'boolean') {
      query.isActive = filters.isActive;
    }

    if (filters.level) {
      query.level = filters.level;
    }

    if (filters.search) {
      query.$or = [
        { title: { $regex: filters.search, $options: 'i' } },
        { description: { $regex: filters.search, $options: 'i' } },
      ];
    }

    const sortOptions = {};
    if (filters.sortBy === 'totalEnrollments') {
      sortOptions.totalEnrollments = filters.order === 'asc' ? 1 : -1;
    } else if (filters.sortBy === 'price') {
      sortOptions.price = filters.order === 'asc' ? 1 : -1;
    } else if (filters.sortBy === 'averageRating') {
      sortOptions.averageRating = filters.order === 'asc' ? 1 : -1;
    } else {
      sortOptions.createdAt = filters.order === 'asc' ? 1 : -1;
    }

    const courses = await Course.find(query)
      .sort(sortOptions)
      .skip(skip)
      .limit(limit)
      .populate('createdBy', 'name email')
      .populate('categoryId', 'name slug parentId')
      .lean();

    const total = await Course.countDocuments(query);

    return {
      courses,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    logger.error('Error fetching admin courses by category:', error);
    throw error;
  }
};

/**
 * Service: Get course content for admin (sections + videos)
 */
const getCourseContentForAdmin = async (courseId, adminId, userRole) => {
  try {
    const course = await Course.findById(courseId)
      .populate('categoryId', 'name slug parentId')
      .lean();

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
      throw new Error('You do not have permission to view this course content');
    }

    const sections = await Section.find({ courseId })
      .sort({ sequenceNumber: 1 })
      .lean();

    const sectionOrder = new Map(
      sections.map((section, index) => [section._id.toString(), index])
    );

    const videos = await Video.find({ courseId }).lean();

    videos.sort((a, b) => {
      const aOrder = sectionOrder.has(a.sectionId?.toString())
        ? sectionOrder.get(a.sectionId.toString())
        : Number.MAX_SAFE_INTEGER;
      const bOrder = sectionOrder.has(b.sectionId?.toString())
        ? sectionOrder.get(b.sectionId.toString())
        : Number.MAX_SAFE_INTEGER;

      if (aOrder !== bOrder) return aOrder - bOrder;
      return (a.sequenceNumber || 0) - (b.sequenceNumber || 0);
    });

    const sectionMap = new Map(
      sections.map((section) => [section._id.toString(), { ...section, videos: [] }])
    );

    const unassigned = [];

    videos.forEach((video) => {
      const key = video.sectionId?.toString();

      if (key && sectionMap.has(key)) {
        sectionMap.get(key).videos.push(video);
      } else {
        unassigned.push(video);
      }
    });

    const orderedSections = Array.from(sectionMap.values());

    if (unassigned.length > 0) {
      orderedSections.push({
        _id: null,
        title: 'Unassigned',
        description: null,
        sequenceNumber: 9999,
        isActive: true,
        videos: unassigned,
      });
    }

    return {
      course,
      sections: orderedSections,
    };
  } catch (error) {
    logger.error('Error fetching course content:', error);
    throw error;
  }
};

/**
 * Service: Get course content for public/student (sections + videos)
 */
const getCourseContentPublic = async (courseId) => {
  try {
    const course = await Course.findById(courseId)
      .populate('categoryId', 'name slug parentId')
      .lean();

    if (!course || !course.isPublished || !course.isActive) {
      throw new Error('Course not found');
    }

    const sections = await Section.find({ courseId, isActive: true })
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

      if (aOrder !== bOrder) return aOrder - bOrder;
      return (a.sequenceNumber || 0) - (b.sequenceNumber || 0);
    });

    const sectionMap = new Map(
      sections.map((section) => [section._id.toString(), { ...section, videos: [] }])
    );

    const unassigned = [];

    videos.forEach((video) => {
      const key = video.sectionId?.toString();

      if (key && sectionMap.has(key)) {
        sectionMap.get(key).videos.push(video);
      } else if (video.isDemo) {
        unassigned.push(video);
      }
    });

    const orderedSections = Array.from(sectionMap.values());

    if (unassigned.length > 0) {
      orderedSections.push({
        _id: null,
        title: 'Demo',
        description: null,
        sequenceNumber: 9999,
        isActive: true,
        videos: unassigned,
      });
    }

    return {
      course,
      sections: orderedSections,
    };
  } catch (error) {
    logger.error('Error fetching public course content:', error);
    throw error;
  }
};

/**
 * Service: Update enrollment count
 * Called after successful enrollment
 */
const incrementEnrollmentCount = async (courseId) => {
  try {
    const course = await Course.findByIdAndUpdate(
      courseId,
      {
        $inc: { totalEnrollments: 1 },
      },
      { new: true }
    );

    return course;
  } catch (error) {
    logger.error('Error incrementing enrollment count:', error);
    throw error;
  }
};

export {
  createCourse,
  getCourses,
  getCourseById,
  getCourseBySlug,
  updateCourse,
  deleteCourse,
  getAdminCourses,
  getAdminCoursesFiltered,
  getAdminCoursesByCategory,
  getCourseContentForAdmin,
  getCourseContentPublic,
  incrementEnrollmentCount,
};
