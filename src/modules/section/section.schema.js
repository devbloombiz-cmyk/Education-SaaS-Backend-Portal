import mongoose from 'mongoose';

const sectionSchema = new mongoose.Schema(
  {
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Course ID is required'],
      index: true,
    },

    title: {
      type: String,
      required: [true, 'Section title is required'],
      trim: true,
      minlength: [2, 'Title must be at least 2 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },

    description: {
      type: String,
      default: null,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },

    sequenceNumber: {
      type: Number,
      required: [true, 'Sequence number is required'],
      min: [1, 'Sequence number must start from 1'],
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
    indexes: [
      { courseId: 1, sequenceNumber: 1 },
      { courseId: 1, createdBy: 1 },
      { createdAt: -1 },
    ],
  }
);

sectionSchema.index(
  { courseId: 1, sequenceNumber: 1 },
  { unique: true }
);

const Section = mongoose.model('Section', sectionSchema);

export default Section;
