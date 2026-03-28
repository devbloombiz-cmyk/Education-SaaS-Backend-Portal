import mongoose from 'mongoose';

const enrollmentSchema = new mongoose.Schema(
  {
    // Student & Course Reference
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

    // Payment Reference
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
      sparse: true,
    },

    razorpayOrderId: {
      type: String,
      default: null,
      sparse: true,
      index: true,
    },

    razorpayPaymentId: {
      type: String,
      default: null,
      sparse: true,
      index: true,
    },

    // Enrollment Status
    status: {
      type: String,
      enum: ['active', 'completed', 'paused', 'cancelled'],
      default: 'active',
      index: true,
    },

    // Enrollment Details
    enrollmentDate: {
      type: Date,
      default: Date.now,
      index: true,
    },

    completionDate: {
      type: Date,
      default: null,
    },

    expiryDate: {
      type: Date,
      default: null,
      // Lifetime access means no expiry
    },

    // Course Progress
    totalVideosWatched: {
      type: Number,
      default: 0,
    },

    lastWatchedVideoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Video',
      default: null,
    },

    overallProgress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    isCompleted: {
      type: Boolean,
      default: false,
      index: true,
    },

    completionPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    // Certificate
    hasCertificate: {
      type: Boolean,
      default: false,
    },

    certificateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Certificate',
      default: null,
      sparse: true,
    },

    certificateIssuedDate: {
      type: Date,
      default: null,
    },

    // Access Control
    allowedToAccess: {
      type: Boolean,
      default: true,
    },

    // Timestamps
    pausedAt: {
      type: Date,
      default: null,
    },

    resumedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    indexes: [
      { studentId: 1, courseId: 1 },
      { studentId: 1, status: 1 },
      { courseId: 1, status: 1 },
      { enrollmentDate: -1 },
      { isCompleted: 1 },
      { certificateId: 1 },
    ],
  }
);

// Unique constraint: One enrollment per student per course
enrollmentSchema.index(
  { studentId: 1, courseId: 1 },
  { unique: true }
);

const Enrollment = mongoose.model('Enrollment', enrollmentSchema);

export default Enrollment;
