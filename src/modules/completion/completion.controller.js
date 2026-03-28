import { sendSuccess, sendError } from '../../utils/response.js';
import { checkCourseCompletion } from './completion.service.js';
import logger from '../../utils/logger.js';

const checkCompletionHandler = async (req, res) => {
  try {
    const studentId = req.user.userId;
    const { courseId } = req.params;

    const result = await checkCourseCompletion(studentId, courseId);

    sendSuccess(res, result, 200, 'Completion status retrieved');
  } catch (error) {
    logger.error('Error in checkCompletionHandler:', error);

    if (error.message.includes('Enrollment not found')) {
      sendError(res, 404, 'Enrollment not found', 'ENROLLMENT_NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to check completion', 'COMPLETION_ERROR');
    }
  }
};

export { checkCompletionHandler };
