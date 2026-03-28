import User from '../user/user.schema.js';
import Role from '../role/role.model.js';
import { generateOTP, hashOTP, compareOTP, isOTPExpired } from '../../utils/otp.js';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../../config/jwt.js';
import env from '../../config/env.js';
import logger from '../../utils/logger.js';
import { sendEmailOTP } from '../../utils/mailer.js';
import { sendWhatsAppOTP } from '../../services/whatsapp.service.js';
import { syncUserEnrollmentState } from '../enrollment/enrollment.service.js';

const STUDENT_ROLE = 'STUDENT';
const MIN_ADMIN_ACCESS_TOKEN_MS = 20 * 60 * 1000;

const parseExpiryToMs = (expiry) => {
  if (typeof expiry === 'number') {
    return expiry * 1000;
  }

  const normalized = String(expiry || '').trim().toLowerCase();
  const match = normalized.match(/^(\d+)\s*([smhd])$/);

  if (!match) {
    return 15 * 60 * 1000;
  }

  const value = Number(match[1]);
  const unit = match[2];

  if (unit === 's') return value * 1000;
  if (unit === 'm') return value * 60 * 1000;
  if (unit === 'h') return value * 60 * 60 * 1000;
  if (unit === 'd') return value * 24 * 60 * 60 * 1000;

  return 15 * 60 * 1000;
};

const getAccessTokenExpiryForRole = (roleName) => {
  if (roleName && roleName !== STUDENT_ROLE) {
    const configuredAdminExpiry = env.JWT_ADMIN_ACCESS_EXPIRY || '20m';
    const configuredAdminExpiryMs = parseExpiryToMs(configuredAdminExpiry);

    if (configuredAdminExpiryMs < MIN_ADMIN_ACCESS_TOKEN_MS) {
      return '20m';
    }

    return configuredAdminExpiry;
  }

  return env.JWT_ACCESS_EXPIRY;
};

const sendMobileOTP = async (mobile, otp) => {
  try {
    await sendWhatsAppOTP(mobile, otp);
  } catch (error) {
    if (env.BONVOICE_STRICT_MODE) {
      throw error;
    }

    logger.warn('WhatsApp OTP send failed, continuing due to non-strict mode', {
      mobile,
      message: error.message,
    });
  }
};

const requestOTP = async (contactInfo, options = {}) => {
  try {
    const { email, mobile, otpType = 'mobile' } = contactInfo;
    const { adminOnly = false } = options;

    if (!mobile) {
      throw new Error('Mobile number is required');
    }

    if (!['email', 'mobile'].includes(otpType)) {
      throw new Error('Invalid otpType. Must be email or mobile');
    }

    const existingUser = await User.findOne({ mobile }).populate('role');

    if (existingUser?.otpLockedUntil && new Date() < existingUser.otpLockedUntil) {
      const remainingTime = Math.ceil((existingUser.otpLockedUntil - new Date()) / 1000 / 60);
      throw new Error(`Too many OTP attempts. Try again in ${remainingTime} minutes`);
    }

    let user = existingUser;

    if (adminOnly) {
      if (!user) {
        throw new Error('Admin user not found');
      }

      if (!user.role || user.role.name === STUDENT_ROLE) {
        throw new Error('Student users cannot login from admin flow');
      }

      if (!user.isActive) {
        throw new Error('User not found or inactive');
      }
    } else {
      if (!user) {
        const studentRole = await Role.findOne({ name: STUDENT_ROLE });
        if (!studentRole) {
          throw new Error('STUDENT role is not configured');
        }

        user = await User.create({
          mobile,
          email: email || undefined,
          role: studentRole._id,
          isVerified: false,
          isActive: true,
          verificationMethod: otpType,
        });
      } else {
        if (!user.isActive) {
          throw new Error('User not found or inactive');
        }

        if (email) {
          if (!user.email) {
            user.email = email;
          } else if (user.email !== email.toLowerCase()) {
            throw new Error('Provided email does not match linked account email');
          }
        }
      }
    }

    if (otpType === 'email') {
      const targetEmail = (email || user.email || '').toLowerCase();

      if (!targetEmail) {
        throw new Error('Email OTP requires linked email on account');
      }

      if (user.email && user.email !== targetEmail) {
        throw new Error('Provided email does not match linked account email');
      }

      user.email = targetEmail;
    }

    const otp = generateOTP();
    user.otpHash = hashOTP(otp);
    user.otpAttempts = 0;
    user.otpCreatedAt = new Date();
    user.otpLockedUntil = null;
    user.verificationMethod = otpType;

    await user.save();

    if (otpType === 'email') {
      await sendEmailOTP(user.email, otp);
    } else {
      await sendMobileOTP(user.mobile, otp);
    }

    logger.info(`OTP requested for user: ${user._id}`, {
      flow: adminOnly ? 'admin' : 'student',
      otpType,
    });

    return {
      userId: user._id,
      message: 'OTP sent successfully',
      expiresIn: env.OTP_EXPIRY_MINUTES * 60,
    };
  } catch (error) {
    logger.error('Error in requestOTP service:', error);
    throw error;
  }
};

const verifyOTP = async (contactInfo, otpInput, options = {}) => {
  try {
    const { mobile } = contactInfo;
    const { adminOnly = false } = options;

    const user = await User.findOne({ mobile }).populate('role');

    if (!user) {
      throw new Error('User not found. Please request OTP first');
    }

    if (!user.isActive) {
      throw new Error('User not found or inactive');
    }

    if (adminOnly && (!user.role || user.role.name === STUDENT_ROLE)) {
      throw new Error('Student users cannot login from admin flow');
    }

    if (user.otpLockedUntil && new Date() < user.otpLockedUntil) {
      throw new Error('Too many OTP attempts. Please try again later');
    }

    if (!user.otpHash || !user.otpCreatedAt) {
      throw new Error('No active OTP found. Please request OTP first');
    }

    if (isOTPExpired(user.otpCreatedAt)) {
      user.otpHash = null;
      user.otpAttempts = 0;
      user.otpCreatedAt = null;
      await user.save();
      throw new Error('OTP has expired. Please request a new OTP');
    }

    if (!compareOTP(otpInput, user.otpHash)) {
      const newAttempts = user.otpAttempts + 1;

      user.otpAttempts = newAttempts;

      if (newAttempts >= env.OTP_MAX_ATTEMPTS) {
        user.otpLockedUntil = new Date(Date.now() + 15 * 60 * 1000);
        await user.save();
        logger.warn(`User locked out due to OTP attempts: ${user._id}`);
        throw new Error('Too many OTP attempts. Please try again in 15 minutes');
      }

      await user.save();
      throw new Error(`Invalid OTP. Attempts remaining: ${env.OTP_MAX_ATTEMPTS - newAttempts}`);
    }

    user.isVerified = true;
    user.otpHash = null;
    user.otpAttempts = 0;
    user.otpCreatedAt = null;
    user.otpLockedUntil = null;
    user.lastLoginAt = new Date();
    user.tokenVersion = (user.tokenVersion || 0) + 1;

    await user.save();
    await user.populate('role');

    if (user.role?.name === STUDENT_ROLE) {
      await syncUserEnrollmentState(user._id);
      await user.populate('role');
    }

    const roleName = user.role ? user.role.name : null;
    const accessTokenExpiry = getAccessTokenExpiryForRole(roleName);
    const accessToken = generateAccessToken(
      user._id,
      roleName,
      accessTokenExpiry,
      user.tokenVersion || 0
    );
    const refreshToken = generateRefreshToken(user._id, user.tokenVersion || 0);

    logger.info(`User verified and logged in: ${user._id}`);

    return {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        isVerified: user.isVerified,
        hasActivePlan: user.hasActivePlan,
        hasAnyEnrollment: user.hasAnyEnrollment,
        dashboardEnabled: user.dashboardEnabled,
        enrollmentStats: user.enrollmentStats,
      },
      accessToken,
      refreshToken,
      accessTokenExpiresInMs: parseExpiryToMs(accessTokenExpiry),
    };
  } catch (error) {
    logger.error('Error in verifyOTP service:', error);
    throw error;
  }
};

const refreshAccessToken = async (refreshToken) => {
  try {
    const decoded = verifyRefreshToken(refreshToken);

    const user = await User.findById(decoded.userId).populate('role');

    if (!user || !user.isActive) {
      throw new Error('User not found or inactive');
    }

    if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      throw new Error('Invalid refresh token');
    }

    const roleName = user.role ? user.role.name : null;
    const accessTokenExpiry = getAccessTokenExpiryForRole(roleName);
    const newAccessToken = generateAccessToken(
      user._id,
      roleName,
      accessTokenExpiry,
      user.tokenVersion || 0
    );

    logger.info(`Access token refreshed for user: ${user._id}`);

    return {
      accessToken: newAccessToken,
      refreshToken,
      accessTokenExpiresInMs: parseExpiryToMs(accessTokenExpiry),
    };
  } catch (error) {
    logger.error('Error in refreshAccessToken service:', error);
    throw error;
  }
};

const logout = async (userId) => {
  try {
    await User.findByIdAndUpdate(userId, { $inc: { tokenVersion: 1 } });

    logger.info(`User logged out: ${userId}`);

    return {
      message: 'Logged out successfully',
    };
  } catch (error) {
    logger.error('Error in logout service:', error);
    throw error;
  }
};

const logoutByRefreshToken = async (refreshToken) => {
  try {
    const decoded = verifyRefreshToken(refreshToken);

    const user = await User.findById(decoded.userId).select('tokenVersion');

    if (!user) {
      return { message: 'Logged out successfully' };
    }

    if ((decoded.tokenVersion ?? 0) === (user.tokenVersion ?? 0)) {
      await User.findByIdAndUpdate(decoded.userId, { $inc: { tokenVersion: 1 } });
    }

    logger.info(`User logged out via refresh token: ${decoded.userId}`);

    return {
      message: 'Logged out successfully',
    };
  } catch (error) {
    logger.warn('Logout via refresh token skipped:', error.message);
    return {
      message: 'Logged out successfully',
    };
  }
};

const getUserProfile = async (userId) => {
  try {
    let user = await User.findById(userId)
      .populate('role')
      .select('-otpHash -otpAttempts -otpCreatedAt -otpLockedUntil');

    if (!user) {
      throw new Error('User not found');
    }

    if (user.role?.name === STUDENT_ROLE) {
      await syncUserEnrollmentState(userId);
      user = await User.findById(userId)
        .populate('role')
        .select('-otpHash -otpAttempts -otpCreatedAt -otpLockedUntil');
    }

    return user;
  } catch (error) {
    logger.error('Error in getUserProfile service:', error);
    throw error;
  }
};

export {
  requestOTP,
  verifyOTP,
  refreshAccessToken,
  logout,
  logoutByRefreshToken,
  getUserProfile,
};
