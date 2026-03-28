import mongoose from 'mongoose';

const RESUME_EXPERIENCE_LEVELS = [
  'FRESHER',
  'UPTO_2_YEARS',
  'TWO_TO_SEVEN_YEARS',
  'ABOVE_7_YEARS',
];

const RESUME_PLAN_TYPES = ['GENERAL', 'ATS', 'COMBO'];

const RESUME_ORDER_STATUSES = [
  'NEW',
  'CONTACTED',
  'IN_PROGRESS',
  'DELIVERED',
  'CANCELLED',
];

const RESUME_PAYMENT_STATUSES = ['COMING_SOON', 'PENDING', 'PAID', 'FAILED', 'REFUNDED'];

const RESUME_DELIVERY_STATUSES = ['NOT_STARTED', 'PROCESSING', 'SENT'];

const fileMetaSchema = new mongoose.Schema(
  {
    originalName: {
      type: String,
      trim: true,
      default: null,
    },
    fileName: {
      type: String,
      trim: true,
      default: null,
    },
    mimeType: {
      type: String,
      trim: true,
      default: null,
    },
    size: {
      type: Number,
      default: null,
    },
    path: {
      type: String,
      trim: true,
      default: null,
    },
  },
  { _id: false }
);

const resumeRequestSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: [120, 'Name cannot exceed 120 characters'],
    },
    mobile: {
      type: String,
      required: true,
      trim: true,
      match: [/^[0-9]{10}$/, 'Please provide a valid 10-digit mobile number'],
      index: true,
    },
    experienceLevel: {
      type: String,
      enum: RESUME_EXPERIENCE_LEVELS,
      required: true,
      index: true,
    },
    planType: {
      type: String,
      enum: RESUME_PLAN_TYPES,
      required: true,
      index: true,
    },
    amountSnapshot: {
      type: Number,
      required: true,
      min: 0,
    },
    hasUploadedBiodata: {
      type: Boolean,
      default: false,
      index: true,
    },
    existingBiodataFile: {
      type: fileMetaSchema,
      default: null,
    },
    orderStatus: {
      type: String,
      enum: RESUME_ORDER_STATUSES,
      default: 'NEW',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: RESUME_PAYMENT_STATUSES,
      default: 'COMING_SOON',
      index: true,
    },
    paymentOrderId: {
      type: String,
      default: null,
      index: true,
    },
    paymentVerifiedAt: {
      type: Date,
      default: null,
    },
    bankStatus: {
      type: String,
      default: null,
    },
    transactionId: {
      type: String,
      default: null,
      index: true,
    },
    deliveryStatus: {
      type: String,
      enum: RESUME_DELIVERY_STATUSES,
      default: 'NOT_STARTED',
      index: true,
    },
    adminNotes: {
      type: String,
      trim: true,
      maxlength: [3000, 'Notes cannot exceed 3000 characters'],
      default: null,
    },
    source: {
      type: String,
      trim: true,
      default: 'WEBSITE_RESUME_BUILDER',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

resumeRequestSchema.index({ createdAt: -1, orderStatus: 1, paymentStatus: 1 });
resumeRequestSchema.index({ mobile: 1, createdAt: -1 });

const ResumeRequest = mongoose.model('ResumeRequest', resumeRequestSchema);

export {
  RESUME_EXPERIENCE_LEVELS,
  RESUME_PLAN_TYPES,
  RESUME_ORDER_STATUSES,
  RESUME_PAYMENT_STATUSES,
  RESUME_DELIVERY_STATUSES,
};

export default ResumeRequest;
