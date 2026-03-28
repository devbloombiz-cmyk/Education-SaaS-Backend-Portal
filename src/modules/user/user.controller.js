import User from './user.schema.js';
import { sendSuccess, sendError } from '../../utils/response.js';
import logger from '../../utils/logger.js';

const completeProfileHandler = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { name, email } = req.body;

    const user = await User.findById(userId);
    if (!user || !user.isActive) {
      return sendError(res, 404, 'User not found', 'USER_NOT_FOUND');
    }

    if (name) {
      user.name = name;
    }

    if (email) {
      const normalizedEmail = email.toLowerCase();

      if (user.email && user.email !== normalizedEmail) {
        return sendError(res, 409, 'Email already linked and cannot be changed', 'EMAIL_IMMUTABLE');
      }

      if (!user.email) {
        const existing = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } });
        if (existing) {
          return sendError(res, 409, 'Email already used by another account', 'EMAIL_EXISTS');
        }

        user.email = normalizedEmail;
      }
    }

    await user.save();

    const safeUser = await User.findById(userId)
      .populate('role')
      .select('-otpHash -otpAttempts -otpCreatedAt -otpLockedUntil');

    return sendSuccess(res, safeUser, 200, 'Profile completed successfully');
  } catch (error) {
    logger.error('Error in completeProfileHandler:', error);
    return sendError(res, 500, 'Failed to complete profile', 'COMPLETE_PROFILE_ERROR');
  }
};

export {
  completeProfileHandler,
};
