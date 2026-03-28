#!/usr/bin/env node
import { connectDB, disconnectDB } from '../config/db.js';
import mongoose from 'mongoose';
import logger from '../utils/logger.js';

const run = async () => {
  try {
    await connectDB();

    const coll = mongoose.connection.collection('videos');
    const sectionsColl = mongoose.connection.collection('sections');

    const indexes = await coll.indexes();
    logger.info('Existing video indexes:', { indexes });

    // Normalize sequence numbers per course to 1..N before enforcing unique index.
    const courseIds = await coll.distinct('courseId');
    for (const courseId of courseIds) {
      const [sections, videos] = await Promise.all([
        sectionsColl.find({ courseId }).sort({ sequenceNumber: 1 }).project({ _id: 1 }).toArray(),
        coll.find({ courseId }).toArray(),
      ]);

      if (!videos.length) continue;

      const sectionOrder = new Map(sections.map((section, index) => [String(section._id), index]));

      videos.sort((a, b) => {
        const aSectionOrder = sectionOrder.has(String(a.sectionId))
          ? sectionOrder.get(String(a.sectionId))
          : Number.MAX_SAFE_INTEGER;
        const bSectionOrder = sectionOrder.has(String(b.sectionId))
          ? sectionOrder.get(String(b.sectionId))
          : Number.MAX_SAFE_INTEGER;

        if (aSectionOrder !== bSectionOrder) return aSectionOrder - bSectionOrder;

        const aSeq = Number(a.sequenceNumber) || 0;
        const bSeq = Number(b.sequenceNumber) || 0;
        if (aSeq !== bSeq) return aSeq - bSeq;

        return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
      });

      const bulk = [];
      videos.forEach((video, index) => {
        const desired = index + 1;
        if (Number(video.sequenceNumber) !== desired) {
          bulk.push({
            updateOne: {
              filter: { _id: video._id },
              update: { $set: { sequenceNumber: desired } },
            },
          });
        }
      });

      if (bulk.length) {
        logger.info('Resequencing videos for course before unique index enforcement', {
          courseId: String(courseId),
          updates: bulk.length,
        });
        await coll.bulkWrite(bulk, { ordered: true });
      }
    }

    // Ensure courseId + sequenceNumber unique index exists.
    const courseIdx = indexes.find((idx) => idx.key && idx.key.courseId === 1 && idx.key.sequenceNumber === 1);
    if (!courseIdx) {
      logger.info('Creating unique index on courseId + sequenceNumber');
      await coll.createIndex({ courseId: 1, sequenceNumber: 1 }, { unique: true, background: true });
    } else if (!courseIdx.unique) {
      logger.warn('Recreating courseId + sequenceNumber as unique index', { name: courseIdx.name });
      await coll.dropIndex(courseIdx.name);
      await coll.createIndex({ courseId: 1, sequenceNumber: 1 }, { unique: true, background: true });
    } else {
      logger.info('Unique courseId + sequenceNumber index already present');
    }

    // Ensure sectionId + sequenceNumber index exists as non-unique lookup index.
    const sectionIdx = indexes.find((idx) => idx.key && idx.key.sectionId === 1 && idx.key.sequenceNumber === 1);
    if (!sectionIdx) {
      logger.info('Creating non-unique index on sectionId + sequenceNumber');
      await coll.createIndex({ sectionId: 1, sequenceNumber: 1 }, { unique: false, background: true });
    } else if (sectionIdx.unique) {
      logger.warn('Recreating sectionId + sequenceNumber as non-unique index', { name: sectionIdx.name });
      await coll.dropIndex(sectionIdx.name);
      await coll.createIndex({ sectionId: 1, sequenceNumber: 1 }, { unique: false, background: true });
    } else {
      logger.info('Non-unique sectionId + sequenceNumber index already present');
    }

    logger.info('Index fix complete');
  } catch (err) {
    logger.error('Index fix failed', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
};

run();
