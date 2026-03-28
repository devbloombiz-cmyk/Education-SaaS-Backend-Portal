import Joi from 'joi';
import mongoose from 'mongoose';

// Enroll in Course Validation
const enrollCourseSchema = Joi.object({
  courseId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .required()
    .messages({
      'any.invalid': 'Invalid course ID format',
    }),
});

// Get Enrollments Query Validation
const getEnrollmentsSchema = Joi.object({
  page: Joi.number()
    .positive()
    .default(1),

  limit: Joi.number()
    .positive()
    .max(50)
    .default(10),

  status: Joi.string()
    .valid('active', 'completed', 'paused', 'cancelled')
    .optional(),

  sortBy: Joi.string()
    .valid('enrollmentDate', 'completionDate', 'overallProgress')
    .default('enrollmentDate'),

  order: Joi.string()
    .valid('asc', 'desc')
    .default('desc'),
});

// Update Enrollment Status Validation
const updateEnrollmentStatusSchema = Joi.object({
  status: Joi.string()
    .valid('active', 'completed', 'paused', 'cancelled')
    .required(),
});

export {
  enrollCourseSchema,
  getEnrollmentsSchema,
  updateEnrollmentStatusSchema,
};
