import { sendSuccess, sendError } from '../../utils/response.js';
import {
  getPublicHeroCards,
  getAdminHeroCards,
  createHeroCard,
  updateHeroCard,
  deleteHeroCard,
} from './hero.service.js';
import logger from '../../utils/logger.js';

const getPublicHeroCardsHandler = async (req, res) => {
  try {
    const cards = await getPublicHeroCards();
    sendSuccess(res, { cards }, 200, 'Hero content retrieved successfully');
  } catch (error) {
    logger.error('Error in getPublicHeroCardsHandler:', error);
    sendError(res, 500, 'Failed to retrieve hero content', 'GET_HERO_CONTENT_ERROR');
  }
};

const getAdminHeroCardsHandler = async (req, res) => {
  try {
    const cards = await getAdminHeroCards();
    sendSuccess(res, { cards }, 200, 'Hero content retrieved successfully');
  } catch (error) {
    logger.error('Error in getAdminHeroCardsHandler:', error);
    sendError(res, 500, 'Failed to retrieve hero content', 'GET_HERO_CONTENT_ERROR');
  }
};

const createHeroCardHandler = async (req, res) => {
  try {
    const creatorId = req.user.userId;
    const card = await createHeroCard(req.body, creatorId);

    sendSuccess(res, card, 201, 'Hero content created successfully');
  } catch (error) {
    logger.error('Error in createHeroCardHandler:', error);
    sendError(res, 500, 'Failed to create hero content', 'CREATE_HERO_CONTENT_ERROR');
  }
};

const updateHeroCardHandler = async (req, res) => {
  try {
    const { itemId } = req.params;
    const updaterId = req.user.userId;
    const card = await updateHeroCard(itemId, req.body, updaterId);

    sendSuccess(res, card, 200, 'Hero content updated successfully');
  } catch (error) {
    logger.error('Error in updateHeroCardHandler:', error);

    if (error.message.includes('not found')) {
      return sendError(res, 404, 'Hero content not found', 'HERO_CONTENT_NOT_FOUND');
    }

    sendError(res, 500, 'Failed to update hero content', 'UPDATE_HERO_CONTENT_ERROR');
  }
};

const deleteHeroCardHandler = async (req, res) => {
  try {
    const { itemId } = req.params;
    const result = await deleteHeroCard(itemId);

    sendSuccess(res, result, 200, 'Hero content deleted successfully');
  } catch (error) {
    logger.error('Error in deleteHeroCardHandler:', error);

    if (error.message.includes('not found')) {
      return sendError(res, 404, 'Hero content not found', 'HERO_CONTENT_NOT_FOUND');
    }

    sendError(res, 500, 'Failed to delete hero content', 'DELETE_HERO_CONTENT_ERROR');
  }
};

export {
  getPublicHeroCardsHandler,
  getAdminHeroCardsHandler,
  createHeroCardHandler,
  updateHeroCardHandler,
  deleteHeroCardHandler,
};
