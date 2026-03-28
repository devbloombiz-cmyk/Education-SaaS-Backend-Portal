import Joi from 'joi';
import mongoose from 'mongoose';

const createPaymentSchema = Joi.object({
  courseId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .required(),
});

const verifyPaymentSchema = Joi.object({
  order_id: Joi.string().trim().required(),
  status: Joi.string().trim().required(),
  signature: Joi.string().trim().required(),
  signature_algorithm: Joi.string().trim().optional(),
});

const refundPaymentSchema = Joi.object({
  order_id: Joi.string().trim().required(),
  amount: Joi.number().positive().required(),
  unique_request_id: Joi.string().trim().max(100).required(),
});

const paymentStatusParamsSchema = Joi.object({
  orderId: Joi.string().trim().required(),
});

const paymentStatusQuerySchema = Joi.object({
  sync: Joi.boolean().truthy('true').falsy('false').optional(),
});

const studentOrdersQuerySchema = Joi.object({
  page: Joi.number().positive().default(1),
  limit: Joi.number().positive().max(50).default(10),
  status: Joi.string().valid('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED').optional(),
});

const receiptParamsSchema = Joi.object({
  orderId: Joi.string().trim().required(),
});

const adminOrdersQuerySchema = Joi.object({
  page: Joi.number().positive().default(1),
  limit: Joi.number().positive().max(100).default(20),
  status: Joi.string().valid('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED').optional(),
  fromDate: Joi.date().iso().optional(),
  toDate: Joi.date().iso().optional(),
  search: Joi.string().trim().max(120).optional(),
  sortBy: Joi.string().valid('createdAt', 'amount', 'verifiedAt', 'status').default('createdAt'),
  order: Joi.string().valid('asc', 'desc').default('desc'),
});

const adminSummaryQuerySchema = Joi.object({
  fromDate: Joi.date().iso().optional(),
  toDate: Joi.date().iso().optional(),
});

export {
  createPaymentSchema,
  verifyPaymentSchema,
  refundPaymentSchema,
  paymentStatusParamsSchema,
  paymentStatusQuerySchema,
  studentOrdersQuerySchema,
  receiptParamsSchema,
  adminOrdersQuerySchema,
  adminSummaryQuerySchema,
};
