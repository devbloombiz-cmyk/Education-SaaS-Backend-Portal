import Joi from 'joi';
import mongoose from 'mongoose';

const createCategorySchema = Joi.object({
  name: Joi.string()
    .min(2)
    .max(100)
    .required(),

  description: Joi.string()
    .max(500)
    .optional(),

  parentId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .allow(null)
    .optional(),

  sequenceNumber: Joi.number()
    .positive()
    .optional(),

  isActive: Joi.boolean()
    .optional(),
});

const updateCategorySchema = Joi.object({
  name: Joi.string()
    .min(2)
    .max(100)
    .optional(),

  description: Joi.string()
    .max(500)
    .optional(),

  parentId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .allow(null)
    .optional(),

  sequenceNumber: Joi.number()
    .positive()
    .optional(),

  isActive: Joi.boolean()
    .optional(),
});

export {
  createCategorySchema,
  updateCategorySchema,
};
