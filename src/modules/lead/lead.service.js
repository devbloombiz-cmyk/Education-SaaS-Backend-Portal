import Lead from './lead.model.js';
import User from '../user/user.schema.js';
import Role from '../role/role.model.js';
import logger from '../../utils/logger.js';

const STUDENT_ROLE = 'STUDENT';

const buildLeadQuery = (filters = {}) => {
  const query = {};

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.source) {
    query.source = filters.source;
  }

  if (filters.assignedTo) {
    query.assignedTo = filters.assignedTo;
  }

  if (filters.search) {
    query.$or = [
      { name: { $regex: filters.search, $options: 'i' } },
      { mobile: { $regex: filters.search, $options: 'i' } },
      { email: { $regex: filters.search, $options: 'i' } },
      { courseInterest: { $regex: filters.search, $options: 'i' } },
      { message: { $regex: filters.search, $options: 'i' } },
    ];
  }

  if (filters.startDate || filters.endDate) {
    query.createdAt = {};

    if (filters.startDate) {
      query.createdAt.$gte = new Date(filters.startDate);
    }

    if (filters.endDate) {
      const end = new Date(filters.endDate);
      end.setHours(23, 59, 59, 999);
      query.createdAt.$lte = end;
    }
  }

  return query;
};

const createPublicLead = async (payload) => {
  try {
    const lead = await Lead.create({
      ...payload,
      source: payload.source || 'WEBSITE',
    });

    return lead;
  } catch (error) {
    logger.error('Error creating public lead:', error);
    throw error;
  }
};

const createAdminLead = async (payload, actorId) => {
  try {
    const lead = await Lead.create({
      ...payload,
      source: payload.source || 'MANUAL',
      createdBy: actorId,
      updatedBy: actorId,
    });

    return lead;
  } catch (error) {
    logger.error('Error creating admin lead:', error);
    throw error;
  }
};

const getAdminLeads = async (filters = {}, page = 1, limit = 20) => {
  try {
    const query = buildLeadQuery(filters);
    const skip = (page - 1) * limit;

    const sortBy = filters.sortBy || 'createdAt';
    const order = filters.order === 'asc' ? 1 : -1;
    const sort = { [sortBy]: order };

    const leads = await Lead.find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('assignedTo', 'name email mobile')
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .populate('convertedStudentId', 'name email mobile')
      .lean();

    const total = await Lead.countDocuments(query);

    return {
      leads,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasMore: skip + leads.length < total,
        nextPage: skip + leads.length < total ? page + 1 : null,
      },
    };
  } catch (error) {
    logger.error('Error fetching leads:', error);
    throw error;
  }
};

const getLeadById = async (leadId) => {
  try {
    const lead = await Lead.findById(leadId)
      .populate('assignedTo', 'name email mobile role')
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .populate('convertedStudentId', 'name email mobile')
      .lean();

    if (!lead) {
      throw new Error('Lead not found');
    }

    return lead;
  } catch (error) {
    logger.error('Error fetching lead by id:', error);
    throw error;
  }
};

const updateLeadStatus = async (leadId, status, actorId) => {
  try {
    const lead = await Lead.findById(leadId);

    if (!lead) {
      throw new Error('Lead not found');
    }

    lead.status = status;
    lead.updatedBy = actorId;
    await lead.save();

    return lead;
  } catch (error) {
    logger.error('Error updating lead status:', error);
    throw error;
  }
};

const updateLeadNotes = async (leadId, notes, actorId) => {
  try {
    const lead = await Lead.findById(leadId);

    if (!lead) {
      throw new Error('Lead not found');
    }

    lead.notes = notes;
    lead.updatedBy = actorId;
    await lead.save();

    return lead;
  } catch (error) {
    logger.error('Error updating lead notes:', error);
    throw error;
  }
};

const assignLead = async (leadId, assignedTo, actorId) => {
  try {
    const lead = await Lead.findById(leadId);

    if (!lead) {
      throw new Error('Lead not found');
    }

    const user = await User.findById(assignedTo).populate('role');

    if (!user || !user.isActive) {
      throw new Error('Assignee user not found or inactive');
    }

    if (!user.role || user.role.name === STUDENT_ROLE) {
      throw new Error('Assignee must be an admin/support user');
    }

    lead.assignedTo = assignedTo;
    lead.updatedBy = actorId;
    await lead.save();

    return lead;
  } catch (error) {
    logger.error('Error assigning lead:', error);
    throw error;
  }
};

const convertLead = async (leadId, actorId, createStudentIfMissing = true) => {
  try {
    const lead = await Lead.findById(leadId);

    if (!lead) {
      throw new Error('Lead not found');
    }

    let studentUser = null;

    if (createStudentIfMissing) {
      studentUser = await User.findOne({ mobile: lead.mobile });

      if (!studentUser) {
        const studentRole = await Role.findOne({ name: STUDENT_ROLE }).select('_id');

        if (!studentRole) {
          throw new Error('STUDENT role is not configured');
        }

        studentUser = await User.create({
          name: lead.name || undefined,
          email: lead.email || undefined,
          mobile: lead.mobile,
          role: studentRole._id,
          isVerified: false,
          isActive: true,
          createdBy: actorId,
          verificationMethod: 'mobile',
        });
      }
    }

    lead.status = 'CONVERTED';
    lead.updatedBy = actorId;
    lead.convertedAt = new Date();
    lead.convertedStudentId = studentUser?._id || lead.convertedStudentId || null;

    await lead.save();

    return {
      lead,
      student: studentUser || null,
    };
  } catch (error) {
    logger.error('Error converting lead:', error);
    throw error;
  }
};

export {
  createPublicLead,
  createAdminLead,
  getAdminLeads,
  getLeadById,
  updateLeadStatus,
  updateLeadNotes,
  assignLead,
  convertLead,
};
