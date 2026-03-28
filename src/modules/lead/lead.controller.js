import { sendSuccess, sendError } from '../../utils/response.js';
import {
  createPublicLead,
  createAdminLead,
  getAdminLeads,
  getLeadById,
  updateLeadStatus,
  updateLeadNotes,
  assignLead,
  convertLead,
} from './lead.service.js';
import logger from '../../utils/logger.js';

const createPublicLeadHandler = async (req, res) => {
  try {
    const lead = await createPublicLead(req.body);

    sendSuccess(res, lead, 201, 'Lead submitted successfully');
  } catch (error) {
    logger.error('Error in createPublicLeadHandler:', error);
    sendError(res, 500, 'Failed to submit lead', 'CREATE_LEAD_ERROR');
  }
};

const createAdminLeadHandler = async (req, res) => {
  try {
    const actorId = req.user.userId;
    const lead = await createAdminLead(req.body, actorId);

    sendSuccess(res, lead, 201, 'Lead created successfully');
  } catch (error) {
    logger.error('Error in createAdminLeadHandler:', error);
    sendError(res, 500, 'Failed to create lead', 'CREATE_LEAD_ERROR');
  }
};

const getAdminLeadsHandler = async (req, res) => {
  try {
    const {
      page,
      limit,
      search,
      status,
      source,
      assignedTo,
      sortBy,
      order,
      startDate,
      endDate,
    } = req.query;

    const filters = {
      search,
      status,
      source,
      assignedTo,
      sortBy,
      order,
      startDate,
      endDate,
    };

    const result = await getAdminLeads(
      filters,
      parseInt(page, 10),
      parseInt(limit, 10)
    );

    sendSuccess(res, result, 200, 'Leads retrieved successfully');
  } catch (error) {
    logger.error('Error in getAdminLeadsHandler:', error);
    sendError(res, 500, 'Failed to retrieve leads', 'GET_LEADS_ERROR');
  }
};

const getLeadByIdHandler = async (req, res) => {
  try {
    const lead = await getLeadById(req.params.id);

    sendSuccess(res, lead, 200, 'Lead retrieved successfully');
  } catch (error) {
    logger.error('Error in getLeadByIdHandler:', error);

    if (error.message.includes('not found')) {
      return sendError(res, 404, 'Lead not found', 'LEAD_NOT_FOUND');
    }

    sendError(res, 500, 'Failed to retrieve lead', 'GET_LEAD_ERROR');
  }
};

const updateLeadStatusHandler = async (req, res) => {
  try {
    const actorId = req.user.userId;
    const lead = await updateLeadStatus(req.params.id, req.body.status, actorId);

    sendSuccess(res, lead, 200, 'Lead status updated successfully');
  } catch (error) {
    logger.error('Error in updateLeadStatusHandler:', error);

    if (error.message.includes('not found')) {
      return sendError(res, 404, 'Lead not found', 'LEAD_NOT_FOUND');
    }

    sendError(res, 500, 'Failed to update lead status', 'UPDATE_LEAD_STATUS_ERROR');
  }
};

const updateLeadNotesHandler = async (req, res) => {
  try {
    const actorId = req.user.userId;
    const lead = await updateLeadNotes(req.params.id, req.body.notes, actorId);

    sendSuccess(res, lead, 200, 'Lead notes updated successfully');
  } catch (error) {
    logger.error('Error in updateLeadNotesHandler:', error);

    if (error.message.includes('not found')) {
      return sendError(res, 404, 'Lead not found', 'LEAD_NOT_FOUND');
    }

    sendError(res, 500, 'Failed to update lead notes', 'UPDATE_LEAD_NOTES_ERROR');
  }
};

const assignLeadHandler = async (req, res) => {
  try {
    const actorId = req.user.userId;
    const lead = await assignLead(req.params.id, req.body.assignedTo, actorId);

    sendSuccess(res, lead, 200, 'Lead assigned successfully');
  } catch (error) {
    logger.error('Error in assignLeadHandler:', error);

    if (error.message.includes('Lead not found')) {
      return sendError(res, 404, 'Lead not found', 'LEAD_NOT_FOUND');
    }

    if (error.message.includes('Assignee')) {
      return sendError(res, 400, error.message, 'INVALID_ASSIGNEE');
    }

    sendError(res, 500, 'Failed to assign lead', 'ASSIGN_LEAD_ERROR');
  }
};

const convertLeadHandler = async (req, res) => {
  try {
    const actorId = req.user.userId;
    const { createStudentIfMissing } = req.body;

    const result = await convertLead(
      req.params.id,
      actorId,
      createStudentIfMissing
    );

    sendSuccess(res, result, 200, 'Lead converted successfully');
  } catch (error) {
    logger.error('Error in convertLeadHandler:', error);

    if (error.message.includes('Lead not found')) {
      return sendError(res, 404, 'Lead not found', 'LEAD_NOT_FOUND');
    }

    if (error.message.includes('STUDENT role is not configured')) {
      return sendError(res, 500, error.message, 'STUDENT_ROLE_MISSING');
    }

    sendError(res, 500, 'Failed to convert lead', 'CONVERT_LEAD_ERROR');
  }
};

export {
  createPublicLeadHandler,
  createAdminLeadHandler,
  getAdminLeadsHandler,
  getLeadByIdHandler,
  updateLeadStatusHandler,
  updateLeadNotesHandler,
  assignLeadHandler,
  convertLeadHandler,
};
