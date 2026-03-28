import Joi from 'joi';

// OTP Request Validation
const requestOTPSchema = Joi.object({
  mobile: Joi.string()
    .trim()
    .pattern(/^[0-9]{10}$/)
    .required(),

  email: Joi.string()
    .email()
    .lowercase()
    .trim()
    .when('otpType', {
      is: 'email',
      then: Joi.required(),
      otherwise: Joi.optional(),
    }),

  otpType: Joi.string()
    .valid('email', 'mobile')
    .default('mobile'),
});

// Verify OTP Validation
const verifyOTPSchema = Joi.object({
  mobile: Joi.string()
    .trim()
    .pattern(/^[0-9]{10}$/)
    .required(),

  otp: Joi.string()
    .length(6)
    .pattern(/^[0-9]+$/)
    .required()
    .messages({
      'string.pattern.base': 'OTP must be 6 digits',
      'string.length': 'OTP must be exactly 6 characters',
    }),
});

const adminRequestOTPSchema = Joi.object({
  mobile: Joi.string()
    .trim()
    .pattern(/^[0-9]{10}$/)
    .required(),
});

const adminVerifyOTPSchema = Joi.object({
  mobile: Joi.string()
    .trim()
    .pattern(/^[0-9]{10}$/)
    .required(),

  otp: Joi.string()
    .length(6)
    .pattern(/^[0-9]+$/)
    .required()
    .messages({
      'string.pattern.base': 'OTP must be 6 digits',
      'string.length': 'OTP must be exactly 6 characters',
    }),
});

// Refresh Token Validation
const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string()
    .optional()
    .messages({
      'any.required': 'Refresh token is required',
    }),
});

// Logout Validation
const logoutSchema = Joi.object({
  refreshToken: Joi.string()
    .optional(),
});

export {
  requestOTPSchema,
  verifyOTPSchema,
  adminRequestOTPSchema,
  adminVerifyOTPSchema,
  refreshTokenSchema,
  logoutSchema,
};
