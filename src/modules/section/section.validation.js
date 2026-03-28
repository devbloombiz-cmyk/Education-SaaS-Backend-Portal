import Joi from 'joi';
import mongoose from 'mongoose';

const createSectionSchema = Joi.object({
  courseId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .required(),

  title: Joi.string()
    .min(2)
    .max(200)
    .required(),

  description: Joi.string()
    .max(1000)
    .optional(),

  sequenceNumber: Joi.number()
    .positive()
    .optional(),

  isActive: Joi.boolean()
    .optional(),
});

const updateSectionSchema = Joi.object({
  title: Joi.string()
    .min(2)
    .max(200)
    .optional(),

  description: Joi.string()
    .max(1000)
    .optional(),

  sequenceNumber: Joi.number()
    .positive()
    .optional(),

  isActive: Joi.boolean()
    .optional(),
});

export {
  createSectionSchema,
  updateSectionSchema,
};
