/**
 * Utility: sequenceManager
 * - shiftSequenceOnInsert: increments sequenceField for docs with sequence >= provided
 * - resequenceAfterDelete: reassigns contiguous sequence numbers starting from 1
 */
const shiftSequenceOnInsert = async (Model, filter, sequenceNumber, sequenceField = 'sequenceNumber') => {
  const query = { ...filter };
  query[sequenceField] = { $gte: sequenceNumber };

  await Model.updateMany(query, { $inc: { [sequenceField]: 1 } });
};

const resequenceAfterDelete = async (Model, filter, sequenceField = 'sequenceNumber') => {
  const docs = await Model.find(filter).sort({ [sequenceField]: 1 }).select('_id').lean();

  if (!docs || docs.length === 0) return;

  const bulk = docs.map((doc, idx) => ({
    updateOne: {
      filter: { _id: doc._id },
      update: { $set: { [sequenceField]: idx + 1 } },
    },
  }));

  if (bulk.length > 0) {
    await Model.bulkWrite(bulk);
  }
};

export { shiftSequenceOnInsert, resequenceAfterDelete };
