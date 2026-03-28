import Enrollment from './enrollment.schema.js';
import Course from '../course/course.schema.js';
import User from '../user/user.schema.js';
import Video from '../video/video.schema.js';
import mongoose from 'mongoose';
import logger from '../../utils/logger.js';

const syncUserEnrollmentState = async (studentId) => {
  const normalizedStudentId =
    typeof studentId === 'string' ? new mongoose.Types.ObjectId(studentId) : studentId;

  const [aggregate] = await Enrollment.aggregate([
    {
      $match: {
        studentId: normalizedStudentId,
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        active: {
          $sum: {
            $cond: [{ $eq: ['$status', 'active'] }, 1, 0],
          },
        },
        completed: {
          $sum: {
            $cond: [{ $eq: ['$status', 'completed'] }, 1, 0],
          },
        },
        paused: {
          $sum: {
            $cond: [{ $eq: ['$status', 'paused'] }, 1, 0],
          },
        },
        cancelled: {
          $sum: {
            $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0],
          },
        },
        lastEnrollmentAt: { $max: '$enrollmentDate' },
      },
    },
  ]);

  const activeEnrollmentCourses = await Enrollment.find({
    studentId: normalizedStudentId,
    status: { $in: ['active', 'completed', 'paused'] },
  }).select('courseId');

  const enrolledCourses = Array.from(
    new Set(activeEnrollmentCourses.map((item) => String(item.courseId)))
  ).map((courseId) => new mongoose.Types.ObjectId(courseId));

  const stats = aggregate || {
    total: 0,
    active: 0,
    completed: 0,
    paused: 0,
    cancelled: 0,
    lastEnrollmentAt: null,
  };

  const hasAnyEnrollment = stats.total > 0;
  const hasActivePlan = stats.active > 0;

  await User.findByIdAndUpdate(normalizedStudentId, {
    hasAnyEnrollment,
    hasActivePlan,
    dashboardEnabled: hasAnyEnrollment,
    enrolledCourses,
    enrollmentStats: {
      total: stats.total,
      active: stats.active,
      completed: stats.completed,
      paused: stats.paused,
      cancelled: stats.cancelled,
      lastEnrollmentAt: stats.lastEnrollmentAt,
    },
  });
};

/**
 * Service: Enroll student in course
 * Only called after successful payment verification
 */
const enrollStudent = async (studentId, courseId, razorpayPaymentId = null, razorpayOrderId = null) => {
  try {
    // Check if course exists
    const course = await Course.findById(courseId);

    if (!course) {
      throw new Error('Course not found');
    }

    // Check if already enrolled
    const existingEnrollment = await Enrollment.findOne({
      studentId,
      courseId,
    });

    if (existingEnrollment) {
      throw new Error('Student is already enrolled in this course');
    }

    // Create enrollment
    const enrollment = new Enrollment({
      studentId,
      courseId,
      razorpayPaymentId,
      razorpayOrderId,
      enrollmentDate: new Date(),
      expiryDate: null, // Lifetime access
      status: 'active',
    });

    await enrollment.save();

    // Update course enrolled students list
    await Course.findByIdAndUpdate(
      courseId,
      { $push: { enrolledStudents: studentId } },
      { new: true }
    );

    await syncUserEnrollmentState(studentId);

    logger.info(`Student ${studentId} enrolled in course ${courseId}`, {
      razorpayPaymentId,
    });

    return enrollment;
  } catch (error) {
    logger.error('Error enrolling student:', error);
    throw error;
  }
};

/**
 * Service: Get student's enrollments
 */
const getStudentEnrollments = async (studentId, page = 1, limit = 10, status = null) => {
  try {
    const skip = (page - 1) * limit;

    const query = { studentId };

    if (status) {
      query.status = status;
    }

    const enrollments = await Enrollment.find(query)
      .populate('courseId', 'title description thumbnail price totalVideos')
      .sort({ enrollmentDate: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Enrollment.countDocuments(query);

    return {
      enrollments,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    logger.error('Error fetching student enrollments:', error);
    throw error;
  }
};

/**
 * Service: Get course enrollments (Admin view)
 */
const getCourseEnrollments = async (courseId, page = 1, limit = 10, adminId, userRole) => {
  try {
    // Verify admin owns the course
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
      throw new Error('You do not have permission to view this course enrollments');
    }

    const skip = (page - 1) * limit;

    const enrollments = await Enrollment.find({ courseId })
      .populate('studentId', 'name email mobile')
      .sort({ enrollmentDate: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Enrollment.countDocuments({ courseId });

    return {
      enrollments,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    logger.error('Error fetching course enrollments:', error);
    throw error;
  }
};

/**
 * Service: Get enrollment by ID
 */
const getEnrollmentById = async (enrollmentId) => {
  try {
    const enrollment = await Enrollment.findById(enrollmentId)
      .populate('studentId')
      .populate('courseId')
      .populate('lastWatchedVideoId');

    if (!enrollment) {
      throw new Error('Enrollment not found');
    }

    return enrollment;
  } catch (error) {
    logger.error('Error fetching enrollment:', error);
    throw error;
  }
};

/**
 * Service: Update enrollment status
 */
const updateEnrollmentStatus = async (enrollmentId, status, studentId = null) => {
  try {
    const enrollment = await Enrollment.findById(enrollmentId);

    if (!enrollment) {
      throw new Error('Enrollment not found');
    }

    // If not admin, only allow student to update their own enrollment
    if (studentId && enrollment.studentId.toString() !== studentId) {
      throw new Error('You do not have permission to update this enrollment');
    }

    enrollment.status = status;

    if (status === 'completed') {
      enrollment.completionDate = new Date();
      enrollment.isCompleted = true;
    }

    if (status === 'paused') {
      enrollment.pausedAt = new Date();
    }

    if (status === 'active') {
      enrollment.resumedAt = new Date();
      enrollment.pausedAt = null;
    }

    await enrollment.save();
    await syncUserEnrollmentState(enrollment.studentId);

    logger.info(`Enrollment ${enrollmentId} status updated to ${status}`);

    return enrollment;
  } catch (error) {
    logger.error('Error updating enrollment status:', error);
    throw error;
  }
};

/**
 * Service: Check if student can access course
 */
const canStudentAccessCourse = async (studentId, courseId) => {
  try {
    const enrollment = await Enrollment.findOne({
      studentId,
      courseId,
    });

    // Student must be enrolled and enrollment must be active
    if (!enrollment || enrollment.status !== 'active') {
      return false;
    }

    // Check expiry date if applicable
    if (enrollment.expiryDate && new Date() > enrollment.expiryDate) {
      return false;
    }

    return true;
  } catch (error) {
    logger.error('Error checking course access:', error);
    throw error;
  }
};

/**
 * Service: Get enrollment by studentId and courseId
 */
const getEnrollmentByStudentAndCourse = async (studentId, courseId) => {
  try {
    const enrollment = await Enrollment.findOne({
      studentId,
      courseId,
    });

    return enrollment || null;
  } catch (error) {
    logger.error('Error fetching enrollment:', error);
    throw error;
  }
};

/**
 * Service: Update last watched video
 */
const updateLastWatchedVideo = async (enrollmentId, videoId) => {
  try {
    const enrollment = await Enrollment.findByIdAndUpdate(
      enrollmentId,
      {
        lastWatchedVideoId: videoId,
      },
      { new: true }
    );

    return enrollment;
  } catch (error) {
    logger.error('Error updating last watched video:', error);
    throw error;
  }
};

export {
  enrollStudent,
  syncUserEnrollmentState,
  getStudentEnrollments,
  getCourseEnrollments,
  getEnrollmentById,
  updateEnrollmentStatus,
  canStudentAccessCourse,
  getEnrollmentByStudentAndCourse,
  updateLastWatchedVideo,
};
