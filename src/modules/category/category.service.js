import Category from './category.schema.js';
import Course from '../course/course.schema.js';
import logger from '../../utils/logger.js';
import { shiftSequenceOnInsert, resequenceAfterDelete } from '../../utils/sequenceManager.js';

const normalizeParentId = (parentId) => {
  if (!parentId) return null;
  return parentId;
};

const getNextSequenceNumber = async (parentId) => {
  const normalizedParentId = normalizeParentId(parentId);

  const lastCategory = await Category.findOne({ parentId: normalizedParentId })
    .sort({ sequenceNumber: -1 })
    .select('sequenceNumber')
    .lean();

  return (lastCategory?.sequenceNumber || 0) + 1;
};

const ensureSequenceAvailable = async (parentId, sequenceNumber, excludeId = null) => {
  const normalizedParentId = normalizeParentId(parentId);
  const query = {
    parentId: normalizedParentId,
    sequenceNumber,
  };

  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  const existing = await Category.findOne(query).select('_id').lean();
  if (existing) {
    throw new Error('Sequence number already exists under this parent category');
  }
};

const createCategory = async (categoryData, adminId) => {
  try {
    const normalizedParentId = normalizeParentId(categoryData.parentId);

    if (normalizedParentId) {
      const parent = await Category.findById(normalizedParentId);

      if (!parent) {
        throw new Error('Parent category not found');
      }
    }

    let sequenceNumber = categoryData.sequenceNumber;
    if (!sequenceNumber) {
      sequenceNumber = await getNextSequenceNumber(normalizedParentId);
    } else {
      // shift existing categories under the same parent to make room
      await shiftSequenceOnInsert(Category, { parentId: normalizedParentId }, sequenceNumber);
    }

    const category = new Category({
      ...categoryData,
      parentId: normalizedParentId,
      sequenceNumber,
      createdBy: adminId,
    });

    await category.save();

    logger.info(`Category created: ${category._id}`);

    return category;
  } catch (error) {
    logger.error('Error creating category:', error);
    throw error;
  }
};

const getCategoriesTree = async () => {
  try {
    const categories = await Category.find({ isActive: true })
      .sort({ parentId: 1, sequenceNumber: 1 })
      .lean();

    const map = new Map();
    const roots = [];

    categories.forEach((category) => {
      map.set(category._id.toString(), { ...category, children: [] });
    });

    categories.forEach((category) => {
      const key = category._id.toString();
      const item = map.get(key);

      if (category.parentId) {
        const parentKey = category.parentId.toString();
        const parent = map.get(parentKey);

        if (parent) {
          parent.children.push(item);
        }
      } else {
        roots.push(item);
      }
    });

    return roots;
  } catch (error) {
    logger.error('Error fetching categories tree:', error);
    throw error;
  }
};

const getAllCategories = async () => {
  try {
    const categories = await Category.find()
      .sort({ parentId: 1, sequenceNumber: 1 })
      .lean();

    return categories;
  } catch (error) {
    logger.error('Error fetching categories:', error);
    throw error;
  }
};

const updateCategory = async (categoryId, updateData) => {
  try {
    const normalizedParentId = Object.prototype.hasOwnProperty.call(updateData, 'parentId')
      ? normalizeParentId(updateData.parentId)
      : undefined;

    if (normalizedParentId) {
      const parent = await Category.findById(normalizedParentId);

      if (!parent) {
        throw new Error('Parent category not found');
      }
    }

    const category = await Category.findById(categoryId);

    if (!category) {
      throw new Error('Category not found');
    }

    const targetParentId = normalizedParentId !== undefined ? normalizedParentId : category.parentId;
    const targetSequenceNumber = updateData.sequenceNumber || category.sequenceNumber;

    if (
      normalizedParentId !== undefined ||
      updateData.sequenceNumber !== undefined
    ) {
      await ensureSequenceAvailable(targetParentId, targetSequenceNumber, categoryId);
    }

    Object.assign(category, {
      ...updateData,
      ...(normalizedParentId !== undefined ? { parentId: normalizedParentId } : {}),
    });
    await category.save();

    logger.info(`Category updated: ${categoryId}`);

    return category;
  } catch (error) {
    logger.error('Error updating category:', error);
    throw error;
  }
};

const deleteCategory = async (categoryId) => {
  try {
    const category = await Category.findById(categoryId);

    if (!category) {
      throw new Error('Category not found');
    }

    const childCount = await Category.countDocuments({ parentId: categoryId });

    if (childCount > 0) {
      throw new Error('Category has subcategories. Remove them first');
    }

    const courseCount = await Course.countDocuments({ categoryId });

    if (courseCount > 0) {
      throw new Error('Category has courses. Move them first');
    }


    await Category.findByIdAndDelete(categoryId);

    // resequence sibling categories under the same parent
    await resequenceAfterDelete(Category, { parentId: category.parentId });

    logger.info(`Category deleted: ${categoryId}`);

    return { message: 'Category deleted successfully' };
  } catch (error) {
    logger.error('Error deleting category:', error);
    throw error;
  }
};

const getCategoryWithChildrenIds = async (categoryId) => {
  const children = await Category.find({ parentId: categoryId })
    .select('_id')
    .lean();

  return [categoryId, ...children.map((child) => child._id)];
};

export {
  createCategory,
  getCategoriesTree,
  getAllCategories,
  updateCategory,
  deleteCategory,
  getCategoryWithChildrenIds,
};
