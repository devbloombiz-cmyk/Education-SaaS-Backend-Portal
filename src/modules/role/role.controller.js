import Role from './role.model.js';
import { sendSuccess, sendError } from '../../utils/response.js';
import logger from '../../utils/logger.js';

const getRolesHandler = async (req, res) => {
  try {
    const roles = await Role.find({}).select('_id name permissions');
    sendSuccess(res, roles, 200, 'Roles retrieved successfully');
  } catch (error) {
    logger.error('Error in getRolesHandler:', error);
    sendError(res, 500, 'Failed to retrieve roles', 'GET_ROLES_ERROR');
  }
};

export { getRolesHandler };