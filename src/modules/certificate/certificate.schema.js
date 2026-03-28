import mongoose from 'mongoose';

const certificateSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },

    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Course ID is required'],
      index: true,
    },

    certificateId: {
      type: String,
      required: [true, 'Certificate ID is required'],
      index: true,
    },

    generatedAt: {
      type: Date,
      default: Date.now,
    },

    pdfUrl: {
      type: String,
      required: [true, 'PDF URL is required'],
    },
  },
  {
    timestamps: true,
    indexes: [
      { userId: 1, courseId: 1 },
      { certificateId: 1 },
      { generatedAt: -1 },
    ],
  }
);

certificateSchema.index(
  { userId: 1, courseId: 1 },
  { unique: true }
);

const Certificate = mongoose.model('Certificate', certificateSchema);

export default Certificate;
