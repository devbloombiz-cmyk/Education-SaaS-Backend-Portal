import Joi from 'joi';
import mongoose from 'mongoose';

// Create Video Validation
const createVideoSchema = Joi.object({
  title: Joi.string()
    .min(3)
    .max(200)
    .required(),

  description: Joi.string()
    .max(1000)
    .optional(),

  courseId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .required(),

  sectionId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .required(),

  provider: Joi.string()
    .valid('YOUTUBE', 'VIMEO')
    .default('YOUTUBE'),

  providerVideoId: Joi.string()
    .min(3)
    .max(120)
    .optional(),

  youtubeVideoId: Joi.string()
    .min(10)
    .max(120)
    .pattern(/^[a-zA-Z0-9_-]+$/)
    .optional()
    .messages({
      'string.pattern.base': 'Invalid video ID format',
    }),

  playbackPolicy: Joi.string()
    .valid('public', 'tokenized', 'domain_restricted')
    .default('tokenized'),

  duration: Joi.number()
    .positive()
    .required()
    .messages({
      'number.positive': 'Duration must be greater than 0',
    }),

  isDemo: Joi.boolean()
    .default(false),

  sequenceNumber: Joi.number()
    .positive()
    .required(),

  thumbnail: Joi.string()
    .uri()
    .optional(),

  transcript: Joi.string()
    .max(10000)
    .optional(),

  resources: Joi.array()
    .items(
      Joi.object({
        name: Joi.string().required(),
        url: Joi.string().uri().required(),
        type: Joi.string().valid('pdf', 'code', 'document', 'link'),
      })
    )
    .optional(),
})
  .or('providerVideoId', 'youtubeVideoId')
  .messages({
    'object.missing': 'Either providerVideoId or youtubeVideoId is required',
});

// Update Video Validation
const updateVideoSchema = Joi.object({
  title: Joi.string()
    .min(3)
    .max(200)
    .optional(),

  description: Joi.string()
    .max(1000)
    .optional(),

  duration: Joi.number()
    .positive()
    .optional(),

  isPublished: Joi.boolean()
    .optional(),

  isDemo: Joi.boolean()
    .optional(),

  requiresEnrollment: Joi.boolean()
    .optional(),

  isActive: Joi.boolean()
    .optional(),

  sequenceNumber: Joi.number()
    .positive()
    .optional(),

  thumbnail: Joi.string()
    .uri()
    .optional(),

  transcript: Joi.string()
    .max(10000)
    .optional(),

  provider: Joi.string()
    .valid('YOUTUBE', 'VIMEO')
    .optional(),

  providerVideoId: Joi.string()
    .min(3)
    .max(120)
    .optional(),

  youtubeVideoId: Joi.string()
    .min(3)
    .max(120)
    .optional(),

  playbackPolicy: Joi.string()
    .valid('public', 'tokenized', 'domain_restricted')
    .optional(),
});

// Get Videos Query Validation
const getVideosSchema = Joi.object({
  courseId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .required(),

  page: Joi.number()
    .positive()
    .default(1),

  limit: Joi.number()
    .positive()
    .max(50)
    .default(20),

  demoOnly: Joi.boolean()
    .default(false),

  sortBy: Joi.string()
    .valid('sequenceNumber', 'createdAt', 'duration')
    .default('sequenceNumber'),
});

export {
  createVideoSchema,
  updateVideoSchema,
  getVideosSchema,
};
