import Joi from 'joi';

const createAdminUserSchema = Joi.object({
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

  mobile: Joi.string()
    .trim()
    .pattern(/^[0-9]{10}$/)
    .required(),

  role: Joi.string()
    .trim()
    .uppercase()
    .valid('ACCOUNTANT', 'COURSE_ADMIN', 'SUPPORT')
    .required(),
});

const disableAdminSchema = Joi.object({
  reason: Joi.string().trim().max(250).optional(),
});

export {
  createAdminUserSchema,
  disableAdminSchema,
};
