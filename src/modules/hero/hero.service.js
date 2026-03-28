import HeroCourseCard from './hero.schema.js';
import logger from '../../utils/logger.js';

const getPublicHeroCards = async () => {
  try {
    const cards = await HeroCourseCard.find({ isActive: true })
      .sort({ sequence: 1, createdAt: -1 })
      .select('delivery titleTop titleBottom description button sequence isActive')
      .lean();

    return cards;
  } catch (error) {
    logger.error('Error fetching public hero cards:', error);
    throw error;
  }
};

const getAdminHeroCards = async () => {
  try {
    const cards = await HeroCourseCard.find({})
      .sort({ sequence: 1, createdAt: -1 })
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .lean();

    return cards;
  } catch (error) {
    logger.error('Error fetching admin hero cards:', error);
    throw error;
  }
};

const createHeroCard = async (payload, creatorId) => {
  try {
    let sequence = payload.sequence;

    if (!sequence) {
      const lastCard = await HeroCourseCard.findOne({})
        .sort({ sequence: -1 })
        .select('sequence')
        .lean();

      sequence = (lastCard?.sequence || 0) + 1;
    }

    const card = await HeroCourseCard.create({
      ...payload,
      sequence,
      createdBy: creatorId,
      updatedBy: creatorId,
    });

    return card;
  } catch (error) {
    logger.error('Error creating hero card:', error);
    throw error;
  }
};

const updateHeroCard = async (itemId, payload, updaterId) => {
  try {
    const card = await HeroCourseCard.findById(itemId);

    if (!card) {
      throw new Error('Hero card not found');
    }

    Object.assign(card, payload, { updatedBy: updaterId });
    await card.save();

    return card;
  } catch (error) {
    logger.error('Error updating hero card:', error);
    throw error;
  }
};

const deleteHeroCard = async (itemId) => {
  try {
    const deleted = await HeroCourseCard.findByIdAndDelete(itemId);

    if (!deleted) {
      throw new Error('Hero card not found');
    }

    return { message: 'Hero card deleted successfully' };
  } catch (error) {
    logger.error('Error deleting hero card:', error);
    throw error;
  }
};

export {
  getPublicHeroCards,
  getAdminHeroCards,
  createHeroCard,
  updateHeroCard,
  deleteHeroCard,
};
