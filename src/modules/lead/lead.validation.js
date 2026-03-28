import Joi from 'joi';
import mongoose from 'mongoose';
import { LEAD_SOURCES, LEAD_STATUSES } from './lead.model.js';

const objectIdValidator = (value, helpers) => {
  if (!mongoose.Types.ObjectId.isValid(value)) {
    return helpers.error('any.invalid');
  }
  return value;
};

const createPublicLeadSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).optional(),
  mobile: Joi.string().trim().pattern(/^[0-9]{10}$/).required(),
  email: Joi.string().trim().lowercase().email().optional(),
  message: Joi.string().trim().max(2000).optional(),
  courseInterest: Joi.string().trim().max(200).optional(),
  source: Joi.string().valid(...LEAD_SOURCES).default('WEBSITE'),
});

const createAdminLeadSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).optional(),
  mobile: Joi.string().trim().pattern(/^[0-9]{10}$/).required(),
  email: Joi.string().trim().lowercase().email().optional(),
  message: Joi.string().trim().max(2000).optional(),
  courseInterest: Joi.string().trim().max(200).optional(),
  source: Joi.string().valid(...LEAD_SOURCES).default('MANUAL'),
  status: Joi.string().valid(...LEAD_STATUSES).optional(),
  notes: Joi.string().trim().max(3000).optional(),
  assignedTo: Joi.string().custom(objectIdValidator).optional(),
});

const leadIdParamSchema = Joi.object({
  id: Joi.string().custom(objectIdValidator).required(),
});

const getAdminLeadsQuerySchema = Joi.object({
  page: Joi.number().integer().positive().default(1),
  limit: Joi.number().integer().positive().max(100).default(20),
  search: Joi.string().trim().max(100).optional(),
  status: Joi.string().valid(...LEAD_STATUSES).optional(),
  source: Joi.string().valid(...LEAD_SOURCES).optional(),
  assignedTo: Joi.string().custom(objectIdValidator).optional(),
  sortBy: Joi.string().valid('createdAt', 'updatedAt', 'name', 'status').default('createdAt'),
  order: Joi.string().valid('asc', 'desc').default('desc'),
  startDate: Joi.date().iso().optional(),
  endDate: Joi.date().iso().optional(),
});

const updateLeadStatusSchema = Joi.object({
  status: Joi.string().valid(...LEAD_STATUSES).required(),
});

const updateLeadNotesSchema = Joi.object({
  notes: Joi.string().allow('', null).trim().max(3000).required(),
});

const assignLeadSchema = Joi.object({
  assignedTo: Joi.string().custom(objectIdValidator).required(),
});

const convertLeadSchema = Joi.object({
  createStudentIfMissing: Joi.boolean().default(true),
});

export {
  createPublicLeadSchema,
  createAdminLeadSchema,
  leadIdParamSchema,
  getAdminLeadsQuerySchema,
  updateLeadStatusSchema,
  updateLeadNotesSchema,
  assignLeadSchema,
  convertLeadSchema,
};
