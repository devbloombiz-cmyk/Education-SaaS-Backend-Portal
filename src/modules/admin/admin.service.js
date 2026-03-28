import User from '../user/user.schema.js';
import Course from '../course/course.schema.js';
import Enrollment from '../enrollment/enrollment.schema.js';
import Video from '../video/video.schema.js';
import Order from '../payment/order.schema.js';
import logger from '../../utils/logger.js';
import Role from '../role/role.model.js';

const getAdminOverview = async () => {
  try {
    // Resolve role id for 'student' (roles are stored as ObjectId refs)
    const studentRole = await Role.findOne({ name: 'STUDENT' });
    const studentRoleId = studentRole ? studentRole._id : null;

    const [
      totalStudents,
      paidStudents,
      totalCourses,
      publishedCourses,
      totalEnrollments,
      activeEnrollments,
      completedEnrollments,
      totalVideos,
    ] = await Promise.all([
      studentRoleId ? User.countDocuments({ role: studentRoleId }) : 0,
      studentRoleId ? User.countDocuments({ role: studentRoleId, hasActivePlan: true }) : 0,
      Course.countDocuments({}),
      Course.countDocuments({ isPublished: true, isActive: true }),
      Enrollment.countDocuments({}),
      Enrollment.countDocuments({ status: 'active' }),
      Enrollment.countDocuments({ isCompleted: true }),
      Video.countDocuments({ isPublished: true, isActive: true }),
    ]);

    const averageProgressAgg = await Enrollment.aggregate([
      {
        $group: {
          _id: null,
          averageProgress: { $avg: '$overallProgress' },
        },
      },
    ]);

    const averageProgress = averageProgressAgg.length > 0
      ? Math.round(averageProgressAgg[0].averageProgress)
      : 0;

    const [financialAgg, recentTransactions, courseCollectionsAgg, enrollmentTrendAgg] = await Promise.all([
      Order.aggregate([
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            totalCollection: {
              $sum: {
                $cond: [{ $eq: ['$status', 'SUCCESS'] }, '$amount', 0],
              },
            },
            pendingCollection: {
              $sum: {
                $cond: [{ $eq: ['$status', 'PENDING'] }, '$amount', 0],
              },
            },
            refundedAmount: {
              $sum: {
                $cond: [{ $eq: ['$status', 'REFUNDED'] }, '$amount', 0],
              },
            },
          },
        },
      ]),
      Order.find({})
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('userId', 'name email mobile')
        .populate('courseId', 'title price')
        .lean(),
      Order.aggregate([
        {
          $match: {
            status: 'SUCCESS',
          },
        },
        {
          $group: {
            _id: '$courseId',
            totalCollection: { $sum: '$amount' },
            orders: { $sum: 1 },
          },
        },
        {
          $sort: {
            totalCollection: -1,
          },
        },
        {
          $limit: 8,
        },
      ]),
      Enrollment.aggregate([
        {
          $match: {
            enrollmentDate: {
              $gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
            },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$enrollmentDate',
              },
            },
            count: { $sum: 1 },
          },
        },
        {
          $sort: {
            _id: 1,
          },
        },
      ]),
    ]);

    const courseIds = courseCollectionsAgg.map((row) => row._id).filter(Boolean);
    const courseMap = new Map(
      (await Course.find({ _id: { $in: courseIds } }).select('title price').lean())
        .map((course) => [String(course._id), course])
    );

    const courseCollections = courseCollectionsAgg.map((row) => {
      const course = courseMap.get(String(row._id));
      return {
        courseId: row._id,
        courseTitle: course?.title || 'Course',
        courseFee: Number(course?.price || 0),
        totalCollection: Number(row.totalCollection || 0),
        orders: Number(row.orders || 0),
      };
    });

    const recentOrderRows = recentTransactions.map((row) => ({
      id: row._id,
      orderId: row.orderId,
      studentName: row?.userId?.name || 'N/A',
      studentEmail: row?.userId?.email || '',
      studentMobile: row?.userId?.mobile || '',
      courseTitle: row?.courseId?.title || 'Course',
      courseFee: Number(row?.courseId?.price || 0),
      amount: Number(row?.amount || 0),
      status: row?.status || 'PENDING',
      paymentMethod: row?.paymentMethod || 'N/A',
      createdAt: row?.createdAt,
    }));

    const enrollmentTrend = enrollmentTrendAgg.map((row) => ({
      date: row._id,
      count: Number(row.count || 0),
    }));

    const financialSummary = financialAgg[0] || {
      totalOrders: 0,
      totalCollection: 0,
      pendingCollection: 0,
      refundedAmount: 0,
    };

    return {
      totalStudents,
      paidStudents,
      totalCourses,
      publishedCourses,
      totalEnrollments,
      activeEnrollments,
      completedEnrollments,
      averageProgress,
      totalVideos,
      totalOrders: Number(financialSummary.totalOrders || 0),
      totalCollection: Number(financialSummary.totalCollection || 0),
      pendingCollection: Number(financialSummary.pendingCollection || 0),
      refundedAmount: Number(financialSummary.refundedAmount || 0),
      recentTransactions: recentOrderRows,
      courseCollections,
      enrollmentTrend,
    };
  } catch (error) {
    logger.error('Error fetching admin overview:', error);
    throw error;
  }
};

export { getAdminOverview };
