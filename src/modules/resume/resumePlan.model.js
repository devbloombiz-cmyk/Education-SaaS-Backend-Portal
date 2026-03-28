import mongoose from 'mongoose';

const experiencePlanSchema = new mongoose.Schema(
  {
    general: {
      type: Number,
      required: true,
      min: 0,
    },
    ats: {
      type: Number,
      required: true,
      min: 0,
    },
    combo: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const resumePlanSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'DEFAULT',
      unique: true,
      index: true,
    },
    plans: {
      fresher: {
        type: experiencePlanSchema,
        required: true,
      },
      upto2Years: {
        type: experiencePlanSchema,
        required: true,
      },
      twoToSevenYears: {
        type: experiencePlanSchema,
        required: true,
      },
      aboveSevenYears: {
        type: experiencePlanSchema,
        required: true,
      },
    },
    isActive: {
      type: Boolean,
      default: true,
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

const ResumePlan = mongoose.model('ResumePlan', resumePlanSchema);

export default ResumePlan;
