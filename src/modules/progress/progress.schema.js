import mongoose from 'mongoose';

const progressSchema = new mongoose.Schema(
  {
    // References
    enrollmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Enrollment',
      required: [true, 'Enrollment ID is required'],
      index: true,
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student ID is required'],
      index: true,
    },

    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Course ID is required'],
      index: true,
    },

    videoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Video',
      required: [true, 'Video ID is required'],
      index: true,
    },

    // Watch Statistics
    totalWatchTime: {
      type: Number, // in seconds
      default: 0,
      min: 0,
    },

    watchPercentage: {
      type: Number, // 0-100%
      default: 0,
      min: 0,
      max: 100,
    },

    isCompleted: {
      type: Boolean,
      default: false,
      index: true,
    },

    completionThreshold: {
      type: Number, // Minimum percentage required (e.g., 95%)
      default: 95,
    },

    // Watch Sessions
    watchSessions: [
      {
        sessionId: {
          type: String,
        },
        startTime: Date,
        endTime: Date,
        watchedDuration: Number, // seconds
        deviceInfo: String,
        ipAddress: String,
      },
    ],

    // Timestamps
    firstWatchedAt: {
      type: Date,
      default: null,
    },

    lastWatchedAt: {
      type: Date,
      default: null,
      index: true,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    // Validation
    isValidated: {
      type: Boolean,
      default: false,
    },

    validatedAt: {
      type: Date,
      default: null,
    },

    validatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    // Video Duration Reference (for server-side validation)
    videoDuration: {
      type: Number,
      required: true,
    },

    // Sequential Access Control
    sequenceNumber: {
      type: Number,
      required: true,
    },

    canAccess: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    indexes: [
      { enrollmentId: 1, videoId: 1 },
      { studentId: 1, courseId: 1 },
      { studentId: 1, videoId: 1 },
      { courseId: 1, isCompleted: 1 },
      { lastWatchedAt: -1 },
      { completedAt: -1 },
    ],
  }
);

// Unique constraint: One progress record per enrollment per video
progressSchema.index(
  { enrollmentId: 1, videoId: 1 },
  { unique: true }
);

const Progress = mongoose.model('Progress', progressSchema);

export default Progress;
