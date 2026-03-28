import User from '../user/user.schema.js';
import Enrollment from '../enrollment/enrollment.schema.js';
import Progress from '../progress/progress.schema.js';
import Order from '../payment/order.schema.js';
import Certificate from '../certificate/certificate.schema.js';
import Course from '../course/course.schema.js';

const getStudentDashboard = async (studentId) => {
  const [profile, enrollments, latestOrders] = await Promise.all([
    User.findById(studentId)
      .select('_id name email mobile role hasActivePlan createdAt')
      .populate('role', 'name permissions')
      .lean(),
    Enrollment.find({ studentId })
      .populate('courseId', 'title thumbnail price currency totalVideos completionThreshold')
      .sort({ enrollmentDate: -1 })
      .lean(),
    Order.find({ userId: studentId })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('courseId', 'title thumbnail price currency')
      .lean(),
  ]);

  const enrollmentIds = enrollments.map((item) => item._id);
  const courseIds = enrollments
    .map((item) => item.courseId?._id)
    .filter(Boolean)
    .map((id) => id.toString());

  const [progressRows, certificates] = await Promise.all([
    enrollmentIds.length
      ? Progress.aggregate([
          { $match: { enrollmentId: { $in: enrollmentIds } } },
          {
            $group: {
              _id: '$enrollmentId',
              totalVideos: { $sum: 1 },
              completedVideos: {
                $sum: {
                  $cond: [{ $eq: ['$isCompleted', true] }, 1, 0],
                },
              },
              lastWatchedAt: { $max: '$lastWatchedAt' },
            },
          },
        ])
      : [],
    courseIds.length
      ? Certificate.find({ userId: studentId, courseId: { $in: courseIds } })
          .select('courseId certificateId generatedAt pdfUrl')
          .lean()
      : [],
  ]);

  const progressByEnrollment = new Map(
    progressRows.map((row) => [String(row._id), row])
  );

  const certificateByCourse = new Map(
    certificates.map((item) => [String(item.courseId), item])
  );

  const enrolledCourses = enrollments.map((enrollment) => {
    const progress = progressByEnrollment.get(String(enrollment._id));
    const certificate = certificateByCourse.get(String(enrollment.courseId?._id || '')) || null;

    return {
      enrollmentId: enrollment._id,
      status: enrollment.status,
      enrollmentDate: enrollment.enrollmentDate,
      overallProgress: enrollment.overallProgress,
      completionPercentage: enrollment.completionPercentage,
      isCompleted: enrollment.isCompleted,
      totalVideosWatched: enrollment.totalVideosWatched,
      lastWatchedVideoId: enrollment.lastWatchedVideoId,
      course: enrollment.courseId,
      progress: {
        totalVideos: progress?.totalVideos || 0,
        completedVideos: progress?.completedVideos || 0,
        lastWatchedAt: progress?.lastWatchedAt || null,
      },
      certificate: certificate
        ? {
            status: 'AVAILABLE',
            certificateId: certificate.certificateId,
            generatedAt: certificate.generatedAt,
            pdfUrl: certificate.pdfUrl,
          }
        : {
            status: enrollment.isCompleted ? 'ELIGIBLE_PENDING_GENERATION' : 'NOT_ELIGIBLE',
            certificateId: null,
            generatedAt: null,
            pdfUrl: null,
          },
    };
  });

  const latestPayments = latestOrders.map((order) => ({
    orderId: order.orderId,
    transactionId: order.transactionId,
    status: order.status,
    bankStatus: order.bankStatus,
    amount: order.amount,
    paymentMethod: order.paymentMethod,
    verifiedAt: order.verifiedAt,
    createdAt: order.createdAt,
    course: order.courseId,
    receiptUrl: `/api/payment/receipt/${order.orderId}`,
  }));

  return {
    profile,
    summary: {
      totalEnrollments: enrollments.length,
      activeEnrollments: enrollments.filter((item) => item.status === 'active').length,
      completedCourses: enrollments.filter((item) => item.isCompleted).length,
      totalOrders: latestOrders.length,
    },
    enrolledCourses,
    latestPayments,
  };
};

const getLearningState = async ({ studentId, courseId }) => {
  const enrollment = await Enrollment.findOne({ studentId, courseId })
    .populate('courseId', 'title completionThreshold totalVideos')
    .populate('lastWatchedVideoId', 'title sequenceNumber provider providerVideoId youtubeVideoId')
    .lean();

  if (!enrollment) {
    throw new Error('ENROLLMENT_NOT_FOUND');
  }

  const progressRows = await Progress.find({ enrollmentId: enrollment._id })
    .populate('videoId', 'title duration sequenceNumber provider providerVideoId youtubeVideoId isDemo')
    .sort({ sequenceNumber: 1 })
    .lean();

  const currentUnlocked = progressRows.find((item) => item.canAccess && !item.isCompleted)
    || progressRows.find((item) => item.canAccess)
    || null;

  const completedVideos = progressRows.filter((item) => item.isCompleted).length;
  const totalVideos = progressRows.length;
  const completionThreshold = enrollment.courseId?.completionThreshold ?? 95;
  const completionPercentage = totalVideos > 0
    ? Math.round((completedVideos / totalVideos) * 100)
    : 0;

  return {
    enrollment: {
      id: enrollment._id,
      status: enrollment.status,
      isCompleted: enrollment.isCompleted,
      completionPercentage: enrollment.completionPercentage,
      overallProgress: enrollment.overallProgress,
      lastWatchedVideo: enrollment.lastWatchedVideoId,
      lastWatchedAt: progressRows.reduce((latest, row) => {
        if (!row.lastWatchedAt) return latest;
        if (!latest) return row.lastWatchedAt;
        return new Date(row.lastWatchedAt) > new Date(latest) ? row.lastWatchedAt : latest;
      }, null),
    },
    course: enrollment.courseId,
    currentUnlockedVideo: currentUnlocked
      ? {
          progressId: currentUnlocked._id,
          canAccess: currentUnlocked.canAccess,
          watchPercentage: currentUnlocked.watchPercentage,
          totalWatchTime: currentUnlocked.totalWatchTime,
          isCompleted: currentUnlocked.isCompleted,
          video: currentUnlocked.videoId,
        }
      : null,
    completion: {
      totalVideos,
      completedVideos,
      computedCompletionPercentage: completionPercentage,
      threshold: completionThreshold,
      isEligible: completionPercentage >= completionThreshold,
    },
  };
};

const getCourseAccessState = async ({ studentId, courseId }) => {
  const [course, enrollment] = await Promise.all([
    Course.findById(courseId)
      .select('_id title price currency isPublished isActive')
      .lean(),
    Enrollment.findOne({ studentId, courseId })
      .select('_id status isCompleted overallProgress completionPercentage')
      .lean(),
  ]);

  if (!course || !course.isActive || !course.isPublished) {
    throw new Error('COURSE_NOT_AVAILABLE');
  }

  if (!enrollment) {
    return {
      course,
      isEnrolled: false,
      hasAccess: false,
      showDashboard: false,
      enrollment: null,
      cta: {
        action: 'BUY_NOW',
        reason: 'NOT_ENROLLED',
      },
    };
  }

  const hasAccess = enrollment.status === 'active';

  let action = 'START_LEARNING';
  let reason = 'ACTIVE_ENROLLMENT';

  if (enrollment.status === 'paused') {
    action = 'RESUME_ENROLLMENT';
    reason = 'ENROLLMENT_PAUSED';
  } else if (enrollment.status === 'cancelled') {
    action = 'BUY_NOW';
    reason = 'ENROLLMENT_CANCELLED';
  } else if (enrollment.isCompleted || enrollment.status === 'completed') {
    action = 'VIEW_CERTIFICATE_OR_REVISIT';
    reason = 'COURSE_COMPLETED';
  }

  return {
    course,
    isEnrolled: true,
    hasAccess,
    showDashboard: true,
    enrollment,
    cta: {
      action,
      reason,
    },
  };
};

const getStudent360ForAdmin = async (studentId) => {
  const [student, enrollments, orders, certificates] = await Promise.all([
    User.findById(studentId)
      .select('_id name email mobile isActive hasActivePlan createdAt')
      .populate('role', 'name permissions')
      .lean(),
    Enrollment.find({ studentId })
      .populate('courseId', 'title thumbnail price currency completionThreshold totalVideos createdBy')
      .sort({ enrollmentDate: -1 })
      .lean(),
    Order.find({ userId: studentId })
      .populate('courseId', 'title price currency')
      .sort({ createdAt: -1 })
      .lean(),
    Certificate.find({ userId: studentId })
      .populate('courseId', 'title')
      .sort({ generatedAt: -1 })
      .lean(),
  ]);

  if (!student) {
    throw new Error('STUDENT_NOT_FOUND');
  }

  const enrollmentIds = enrollments.map((item) => item._id);
  const progressRows = enrollmentIds.length
    ? await Progress.aggregate([
        { $match: { enrollmentId: { $in: enrollmentIds } } },
        {
          $group: {
            _id: '$enrollmentId',
            totalVideos: { $sum: 1 },
            completedVideos: {
              $sum: {
                $cond: [{ $eq: ['$isCompleted', true] }, 1, 0],
              },
            },
            lastWatchedAt: { $max: '$lastWatchedAt' },
          },
        },
      ])
    : [];

  const progressByEnrollment = new Map(
    progressRows.map((item) => [String(item._id), item])
  );

  const enrichedEnrollments = enrollments.map((item) => ({
    ...item,
    progressSummary: progressByEnrollment.get(String(item._id)) || {
      totalVideos: 0,
      completedVideos: 0,
      lastWatchedAt: null,
    },
  }));

  return {
    student,
    summary: {
      totalEnrollments: enrollments.length,
      totalOrders: orders.length,
      successfulOrders: orders.filter((item) => item.status === 'SUCCESS').length,
      certificatesIssued: certificates.length,
    },
    enrollments: enrichedEnrollments,
    payments: orders,
    certificates,
  };
};

const getCourseStudentsForAdmin = async ({
  courseId,
  status,
  progressMin,
  progressMax,
  fromDate,
  toDate,
  page = 1,
  limit = 20,
}) => {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (safePage - 1) * safeLimit;

  const query = { courseId };

  if (status) {
    query.status = status;
  }

  if (fromDate || toDate) {
    query.enrollmentDate = {};
    if (fromDate) {
      query.enrollmentDate.$gte = new Date(fromDate);
    }
    if (toDate) {
      query.enrollmentDate.$lte = new Date(toDate);
    }
  }

  if (progressMin !== undefined || progressMax !== undefined) {
    query.overallProgress = {};
    if (progressMin !== undefined) {
      query.overallProgress.$gte = Number(progressMin);
    }
    if (progressMax !== undefined) {
      query.overallProgress.$lte = Number(progressMax);
    }
  }

  const [course, enrollments, total] = await Promise.all([
    Course.findById(courseId)
      .select('_id title createdBy price currency completionThreshold')
      .lean(),
    Enrollment.find(query)
      .populate('studentId', 'name email mobile isActive')
      .sort({ enrollmentDate: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Enrollment.countDocuments(query),
  ]);

  if (!course) {
    throw new Error('COURSE_NOT_FOUND');
  }

  const enrollmentIds = enrollments.map((item) => item._id);
  const studentIds = enrollments.map((item) => item.studentId?._id).filter(Boolean);

  const [progressRows, orderRows] = await Promise.all([
    enrollmentIds.length
      ? Progress.aggregate([
          { $match: { enrollmentId: { $in: enrollmentIds } } },
          {
            $group: {
              _id: '$enrollmentId',
              totalVideos: { $sum: 1 },
              completedVideos: {
                $sum: {
                  $cond: [{ $eq: ['$isCompleted', true] }, 1, 0],
                },
              },
              lastWatchedAt: { $max: '$lastWatchedAt' },
            },
          },
        ])
      : [],
    studentIds.length
      ? Order.find({ userId: { $in: studentIds }, courseId })
          .select('userId orderId status amount paymentMethod verifiedAt createdAt')
          .sort({ createdAt: -1 })
          .lean()
      : [],
  ]);

  const progressByEnrollment = new Map(progressRows.map((item) => [String(item._id), item]));

  const latestOrderByStudent = new Map();
  for (const order of orderRows) {
    const key = String(order.userId);
    if (!latestOrderByStudent.has(key)) {
      latestOrderByStudent.set(key, order);
    }
  }

  const items = enrollments.map((item) => {
    const studentId = String(item.studentId?._id || '');
    const latestOrder = latestOrderByStudent.get(studentId) || null;

    return {
      ...item,
      progressSummary: progressByEnrollment.get(String(item._id)) || {
        totalVideos: 0,
        completedVideos: 0,
        lastWatchedAt: null,
      },
      latestPayment: latestOrder,
    };
  });

  return {
    course,
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.ceil(total / safeLimit),
    },
  };
};

export {
  getStudentDashboard,
  getLearningState,
  getCourseAccessState,
  getStudent360ForAdmin,
  getCourseStudentsForAdmin,
};
