import Enrollment from '../enrollment/enrollment.schema.js';
import Progress from '../progress/progress.schema.js';
import Video from '../video/video.schema.js';
import logger from '../../utils/logger.js';

const checkCourseCompletion = async (studentId, courseId) => {
  try {
    const enrollment = await Enrollment.findOne({ studentId, courseId });

    if (!enrollment) {
      throw new Error('Enrollment not found');
    }

    const totalVideos = await Video.countDocuments({
      courseId,
      isPublished: true,
      isActive: true,
    });

    const completedVideos = await Progress.countDocuments({
      studentId,
      courseId,
      isCompleted: true,
    });

    const percentage = totalVideos > 0
      ? Math.round((completedVideos / totalVideos) * 100)
      : 0;

    return {
      completed: totalVideos > 0 && completedVideos >= totalVideos,
      percentage,
      totalVideos,
      completedVideos,
    };
  } catch (error) {
    logger.error('Error checking completion:', error);
    throw error;
  }
};

export { checkCourseCompletion };
