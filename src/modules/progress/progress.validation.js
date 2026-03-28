import Joi from 'joi';
import mongoose from 'mongoose';

// Update Video Progress Validation
const updateProgressSchema = Joi.object({
  enrollmentId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .required(),

  videoId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .required(),

  totalWatchTime: Joi.number()
    .min(0)
    .required()
    .messages({
      'number.min': 'Watch time cannot be negative',
    }),

  watchPercentage: Joi.number()
    .min(0)
    .max(100)
    .required()
    .messages({
      'number.max': 'Watch percentage cannot exceed 100%',
    }),

  runtimeDuration: Joi.number()
    .min(1)
    .optional(),

  deviceInfo: Joi.string()
    .max(2000)
    .optional(),

  ipAddress: Joi.string()
    .optional(),
});

// Update Progress by Course (simplified API)
const updateProgressByCourseSchema = Joi.object({
  courseId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .required(),

  videoId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .required(),

  watchedSeconds: Joi.number()
    .min(0)
    .required()
    .messages({
      'number.min': 'Watched seconds cannot be negative',
    }),

  watchPercentage: Joi.number()
    .min(0)
    .max(100)
    .optional(),

  runtimeDuration: Joi.number()
    .min(1)
    .optional(),
});

// Course Progress Params Validation
const getCourseProgressParamsSchema = Joi.object({
  courseId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .required(),
});

// Get Progress Query Validation
const getProgressSchema = Joi.object({
  page: Joi.number()
    .positive()
    .default(1),

  limit: Joi.number()
    .positive()
    .max(50)
    .default(20),

  sortBy: Joi.string()
    .valid('sequenceNumber', 'lastWatchedAt', 'completedAt', 'watchPercentage')
    .default('sequenceNumber'),
});

// Mark Video Completed Validation (Server-side only)
const markCompletedSchema = Joi.object({
  enrollmentId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .required(),

  videoId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .required(),
});

export {
  updateProgressSchema,
  updateProgressByCourseSchema,
  getCourseProgressParamsSchema,
  getProgressSchema,
  markCompletedSchema,
};
