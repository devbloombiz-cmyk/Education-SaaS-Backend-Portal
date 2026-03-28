import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      minlength: [2, 'Name must be at least 2 characters long'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },

    email: {
      type: String,
      sparse: true,
      lowercase: true,
      trim: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email'],
      index: true,
    },

    mobile: {
      type: String,
      required: [true, 'Mobile is required'],
      trim: true,
      match: [/^[0-9]{10}$/, 'Please provide a valid 10-digit mobile number'],
      unique: true,
      index: true,
    },

    role: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
      required: true,
      index: true,
    },

    isVerified: {
      type: Boolean,
      default: false,
      index: true,
    },

    verificationMethod: {
      type: String,
      enum: ['email', 'mobile'],
      sparse: true,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    lastLoginAt: {
      type: Date,
      default: null,
    },

    otpHash: {
      type: String,
      default: null,
    },

    otpCreatedAt: {
      type: Date,
      default: null,
    },

    otpAttempts: {
      type: Number,
      default: 0,
    },

    otpLockedUntil: {
      type: Date,
      default: null,
    },

    tokenVersion: {
      type: Number,
      default: 0,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    avatar: {
      type: String,
      default: null,
    },

    bio: {
      type: String,
      maxlength: [500, 'Bio cannot exceed 500 characters'],
    },

    hasActivePlan: {
      type: Boolean,
      default: false,
      index: true,
    },

    enrolledCourses: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
      },
    ],

    hasAnyEnrollment: {
      type: Boolean,
      default: false,
      index: true,
    },

    dashboardEnabled: {
      type: Boolean,
      default: false,
      index: true,
    },

    enrollmentStats: {
      total: {
        type: Number,
        default: 0,
      },
      active: {
        type: Number,
        default: 0,
      },
      completed: {
        type: Number,
        default: 0,
      },
      paused: {
        type: Number,
        default: 0,
      },
      cancelled: {
        type: Number,
        default: 0,
      },
      lastEnrollmentAt: {
        type: Date,
        default: null,
      },
    },

    lastLoginIP: {
      type: String,
      default: null,
    },

    loginAttempts: {
      type: Number,
      default: 0,
    },

    loginLockedUntil: {
      type: Date,
      default: null,
    },

    deactivatedAt: {
      type: Date,
      default: null,
    },

    deactivationReason: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    indexes: [
      { email: 1, role: 1 },
      { mobile: 1, role: 1 },
      { isVerified: 1, isActive: 1 },
      { createdAt: -1 },
    ],
  }
);

userSchema.index({ email: 1 }, { sparse: true, unique: true });
userSchema.index({ mobile: 1 }, { unique: true });

userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ hasActivePlan: 1, isActive: 1 });
userSchema.index({ enrolledCourses: 1 });
userSchema.index({ hasAnyEnrollment: 1, dashboardEnabled: 1 });

const User = mongoose.model('User', userSchema);

export default User;
