import Joi from 'joi';

const completeProfileSchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(2)
    .max(100)
    .optional(),

  email: Joi.string()
    .email()
    .lowercase()
    .trim()
    .optional(),
}).or('name', 'email');

export {
  completeProfileSchema,
};
