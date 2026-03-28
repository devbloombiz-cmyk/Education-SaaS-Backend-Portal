import Section from './section.schema.js';
import Course from '../course/course.schema.js';
import Video from '../video/video.schema.js';
import logger from '../../utils/logger.js';
import { shiftSequenceOnInsert, resequenceAfterDelete } from '../../utils/sequenceManager.js';

const createSection = async (sectionData, adminId, userRole) => {
  try {
    const course = await Course.findById(sectionData.courseId);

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
      throw new Error('You do not have permission to add sections to this course');
    }

    let sequenceNumber = sectionData.sequenceNumber;

    if (!sequenceNumber) {
      const lastSection = await Section.findOne({ courseId: sectionData.courseId })
        .sort({ sequenceNumber: -1 })
        .select('sequenceNumber')
        .lean();

      sequenceNumber = (lastSection?.sequenceNumber || 0) + 1;
    } else {
      // shift existing sections to make room for the provided sequenceNumber
      await shiftSequenceOnInsert(Section, { courseId: sectionData.courseId }, sequenceNumber);
    }

    const section = new Section({
      ...sectionData,
      sequenceNumber,
      createdBy: adminId,
    });

    await section.save();

    logger.info(`Section created: ${section._id} for course ${sectionData.courseId}`);

    return section;
  } catch (error) {
    logger.error('Error creating section:', error);
    throw error;
  }
};

const getSectionsByCourse = async (courseId, adminId, userRole) => {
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
      throw new Error('You do not have permission to view these sections');
    }

    const sections = await Section.find({ courseId })
      .sort({ sequenceNumber: 1 })
      .lean();

    return sections;
  } catch (error) {
    logger.error('Error fetching sections:', error);
    throw error;
  }
};

const getPublicSectionsByCourse = async (courseId) => {
  try {
    const course = await Course.findById(courseId);

    if (!course || !course.isPublished || !course.isActive) {
      throw new Error('Course not found');
    }

    const sections = await Section.find({ courseId, isActive: true })
      .sort({ sequenceNumber: 1 })
      .lean();

    return sections;
  } catch (error) {
    logger.error('Error fetching public sections:', error);
    throw error;
  }
};

const updateSection = async (sectionId, updateData, adminId, userRole) => {
  try {
    const section = await Section.findById(sectionId);

    if (!section) {
      throw new Error('Section not found');
    }

    const course = await Course.findById(section.courseId);

    const userPermissions = Array.isArray(userRole?.permissions) ? userRole.permissions : [];
    const userRoleName = typeof userRole === 'string' ? userRole : userRole?.name;

    const canManageCourse =
      course.createdBy.toString() === adminId ||
      userRoleName === 'SUPER_ADMIN' ||
      userPermissions.includes('MANAGE_COURSES');

    if (!canManageCourse) {
      throw new Error('You do not have permission to update this section');
    }

    Object.assign(section, updateData);
    await section.save();

    logger.info(`Section updated: ${sectionId}`);

    return section;
  } catch (error) {
    logger.error('Error updating section:', error);
    throw error;
  }
};

const deleteSection = async (sectionId, adminId, userRole) => {
  try {
    const section = await Section.findById(sectionId);

    if (!section) {
      throw new Error('Section not found');
    }

    const course = await Course.findById(section.courseId);

    const userPermissions = Array.isArray(userRole?.permissions) ? userRole.permissions : [];
    const userRoleName = typeof userRole === 'string' ? userRole : userRole?.name;

    const canManageCourse =
      course.createdBy.toString() === adminId ||
      userRoleName === 'SUPER_ADMIN' ||
      userPermissions.includes('MANAGE_COURSES');

    if (!canManageCourse) {
      throw new Error('You do not have permission to delete this section');
    }

    const videoCount = await Video.countDocuments({ sectionId });

    if (videoCount > 0) {
      throw new Error('Section has videos. Remove videos before deleting');
    }

    await Section.findByIdAndDelete(sectionId);

    // resequence remaining sections in the course
    await resequenceAfterDelete(Section, { courseId: section.courseId });

    logger.info(`Section deleted: ${sectionId}`);

    return { message: 'Section deleted successfully' };
  } catch (error) {
    logger.error('Error deleting section:', error);
    throw error;
  }
};

export {
  createSection,
  getSectionsByCourse,
  getPublicSectionsByCourse,
  updateSection,
  deleteSection,
};
