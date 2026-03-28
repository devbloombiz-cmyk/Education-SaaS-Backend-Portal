import mongoose from 'mongoose';

const LEAD_SOURCES = [
  'WEBSITE',
  'INSTAGRAM_AD',
  'FACEBOOK_AD',
  'GOOGLE_AD',
  'WHATSAPP',
  'REFERRAL',
  'MANUAL',
];

const LEAD_STATUSES = [
  'NEW',
  'CONTACTED',
  'INTERESTED',
  'DEMO_BOOKED',
  'NOT_INTERESTED',
  'CONVERTED',
];

const leadSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },

    mobile: {
      type: String,
      required: [true, 'Mobile is required'],
      trim: true,
      match: [/^[0-9]{10}$/, 'Please provide a valid 10-digit mobile number'],
      index: true,
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
      sparse: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email'],
      index: true,
    },

    message: {
      type: String,
      trim: true,
      maxlength: [2000, 'Message cannot exceed 2000 characters'],
      default: null,
    },

    courseInterest: {
      type: String,
      trim: true,
      maxlength: [200, 'Course interest cannot exceed 200 characters'],
      default: null,
    },

    source: {
      type: String,
      enum: LEAD_SOURCES,
      default: 'WEBSITE',
      index: true,
    },

    status: {
      type: String,
      enum: LEAD_STATUSES,
      default: 'NEW',
      index: true,
    },

    notes: {
      type: String,
      trim: true,
      maxlength: [3000, 'Notes cannot exceed 3000 characters'],
      default: null,
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    convertedStudentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    convertedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

leadSchema.index({ status: 1, source: 1, createdAt: -1 });
leadSchema.index({ mobile: 1, createdAt: -1 });
leadSchema.index({ assignedTo: 1, status: 1, createdAt: -1 });

const Lead = mongoose.model('Lead', leadSchema);

export { LEAD_SOURCES, LEAD_STATUSES };
export default Lead;
