import Joi from 'joi';
import mongoose from 'mongoose';

// Create Course Validation
const createCourseSchema = Joi.object({
  title: Joi.string()
    .min(5)
    .max(200)
    .required()
    .messages({
      'string.min': 'Title must be at least 5 characters',
      'any.required': 'Title is required',
    }),

  description: Joi.string()
    .min(20)
    .max(2000)
    .required(),

  categoryId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .messages({
      'any.invalid': 'Invalid categoryId format',
      'any.required': 'categoryId is required',
    })
    .required(),

  price: Joi.number()
    .min(0)
    .required(),

  currency: Joi.string()
    .valid('INR', 'USD', 'EUR')
    .default('INR'),

  demoVideosCount: Joi.number()
    .min(0)
    .max(5)
    .default(0),

  thumbnail: Joi.string()
    .uri()
    .optional()
    .messages({
      'string.uri': 'Thumbnail must be a valid URL',
    }),

  level: Joi.string()
    .valid('beginner', 'intermediate', 'advanced')
    .default('beginner'),

  tags: Joi.array()
    .items(Joi.string().max(50))
    .max(10),

  requirements: Joi.array()
    .items(Joi.string())
    .optional(),

  learningOutcomes: Joi.array()
    .items(Joi.string())
    .optional(),

  completionThreshold: Joi.number()
    .min(0)
    .max(100)
    .default(95),

  isPublished: Joi.boolean()
    .optional(),

  isActive: Joi.boolean()
    .optional(),
});

// Update Course Validation
const updateCourseSchema = Joi.object({
  title: Joi.string()
    .min(5)
    .max(200)
    .optional(),

  description: Joi.string()
    .min(20)
    .max(2000)
    .optional(),

  categoryId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .optional(),

  price: Joi.number()
    .min(0)
    .optional(),

  isPublished: Joi.boolean()
    .optional(),

  isActive: Joi.boolean()
    .optional(),

  thumbnail: Joi.string()
    .uri()
    .optional(),

  level: Joi.string()
    .valid('beginner', 'intermediate', 'advanced')
    .optional(),

  tags: Joi.array()
    .items(Joi.string().max(50))
    .max(10)
    .optional(),

  completionThreshold: Joi.number()
    .min(0)
    .max(100)
    .optional(),
});

// Get Courses Query Validation
const getCoursesSchema = Joi.object({
  page: Joi.number()
    .positive()
    .default(1),

  limit: Joi.number()
    .positive()
    .max(50)
    .default(10),

  categoryId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .optional(),

  categoryIds: Joi.string()
    .trim()
    .optional(),

  level: Joi.string()
    .valid('beginner', 'intermediate', 'advanced')
    .optional(),

  search: Joi.string()
    .max(100)
    .optional(),

  sortBy: Joi.string()
    .valid('createdAt', 'totalEnrollments', 'price', 'averageRating', 'title')
    .default('createdAt'),

  order: Joi.string()
    .valid('asc', 'desc')
    .default('desc'),
});

export {
  createCourseSchema,
  updateCourseSchema,
  getCoursesSchema,
};
