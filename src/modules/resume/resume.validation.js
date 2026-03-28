import Joi from 'joi';
import mongoose from 'mongoose';
import {
  RESUME_EXPERIENCE_LEVELS,
  RESUME_PLAN_TYPES,
  RESUME_ORDER_STATUSES,
  RESUME_PAYMENT_STATUSES,
  RESUME_DELIVERY_STATUSES,
} from './resumeRequest.model.js';

const objectIdValidator = (value, helpers) => {
  if (!mongoose.Types.ObjectId.isValid(value)) {
    return helpers.error('any.invalid');
  }
  return value;
};

const moneySchema = Joi.number().min(0).max(1000000).precision(2).required();

const createPublicResumeRequestSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  mobile: Joi.string().trim().pattern(/^[0-9]{10}$/).required(),
  experienceLevel: Joi.string().valid(...RESUME_EXPERIENCE_LEVELS).required(),
  planType: Joi.string().valid(...RESUME_PLAN_TYPES).required(),
});

const resumeRequestIdParamSchema = Joi.object({
  id: Joi.string().custom(objectIdValidator).required(),
});

const createResumePaymentSchema = Joi.object({
  requestId: Joi.string().custom(objectIdValidator).required(),
});

const resumePaymentStatusParamSchema = Joi.object({
  orderId: Joi.string().trim().required(),
});

const getAdminResumeRequestsQuerySchema = Joi.object({
  page: Joi.number().integer().positive().default(1),
  limit: Joi.number().integer().positive().max(100).default(20),
  search: Joi.string().trim().max(120).optional(),
  orderStatus: Joi.string().valid(...RESUME_ORDER_STATUSES).optional(),
  paymentStatus: Joi.string().valid(...RESUME_PAYMENT_STATUSES).optional(),
  deliveryStatus: Joi.string().valid(...RESUME_DELIVERY_STATUSES).optional(),
  experienceLevel: Joi.string().valid(...RESUME_EXPERIENCE_LEVELS).optional(),
  sortBy: Joi.string().valid('createdAt', 'updatedAt', 'name', 'amountSnapshot').default('createdAt'),
  order: Joi.string().valid('asc', 'desc').default('desc'),
  startDate: Joi.date().iso().optional(),
  endDate: Joi.date().iso().optional(),
});

const updateResumeRequestSchema = Joi.object({
  orderStatus: Joi.string().valid(...RESUME_ORDER_STATUSES).optional(),
  paymentStatus: Joi.string().valid(...RESUME_PAYMENT_STATUSES).optional(),
  deliveryStatus: Joi.string().valid(...RESUME_DELIVERY_STATUSES).optional(),
  adminNotes: Joi.string().allow('', null).trim().max(3000).optional(),
})
  .or('orderStatus', 'paymentStatus', 'deliveryStatus', 'adminNotes')
  .required();

const updateResumePlansSchema = Joi.object({
  plans: Joi.object({
    fresher: Joi.object({
      general: moneySchema,
      ats: moneySchema,
      combo: moneySchema,
    }).required(),
    upto2Years: Joi.object({
      general: moneySchema,
      ats: moneySchema,
      combo: moneySchema,
    }).required(),
    twoToSevenYears: Joi.object({
      general: moneySchema,
      ats: moneySchema,
      combo: moneySchema,
    }).required(),
    aboveSevenYears: Joi.object({
      general: moneySchema,
      ats: moneySchema,
      combo: moneySchema,
    }).required(),
  }).required(),
});

export {
  createPublicResumeRequestSchema,
  resumeRequestIdParamSchema,
  createResumePaymentSchema,
  resumePaymentStatusParamSchema,
  getAdminResumeRequestsQuerySchema,
  updateResumeRequestSchema,
  updateResumePlansSchema,
};
