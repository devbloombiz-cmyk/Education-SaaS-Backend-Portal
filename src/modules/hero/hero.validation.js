import Joi from 'joi';
import mongoose from 'mongoose';

const objectIdValidator = (value, helpers) => {
  if (!mongoose.Types.ObjectId.isValid(value)) {
    return helpers.error('any.invalid');
  }

  return value;
};

const heroCardBase = {
  delivery: Joi.string()
    .valid('Online', 'Offline')
    .required(),

  titleTop: Joi.string()
    .trim()
    .min(3)
    .max(32)
    .required(),

  titleBottom: Joi.string()
    .trim()
    .min(3)
    .max(36)
    .required(),

  description: Joi.string()
    .trim()
    .min(20)
    .max(150)
    .required(),

  button: Joi.string()
    .trim()
    .min(2)
    .max(20)
    .required(),

  sequence: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .optional(),

  isActive: Joi.boolean()
    .optional(),
};

const createHeroCardSchema = Joi.object(heroCardBase);

const updateHeroCardSchema = Joi.object({
  delivery: Joi.string().valid('Online', 'Offline').optional(),
  titleTop: Joi.string().trim().min(3).max(32).optional(),
  titleBottom: Joi.string().trim().min(3).max(36).optional(),
  description: Joi.string().trim().min(20).max(150).optional(),
  button: Joi.string().trim().min(2).max(20).optional(),
  sequence: Joi.number().integer().min(1).max(100).optional(),
  isActive: Joi.boolean().optional(),
});

const heroCardParamSchema = Joi.object({
  itemId: Joi.string()
    .custom(objectIdValidator)
    .required()
    .messages({
      'any.invalid': 'Invalid itemId format',
    }),
});

export {
  createHeroCardSchema,
  updateHeroCardSchema,
  heroCardParamSchema,
};
