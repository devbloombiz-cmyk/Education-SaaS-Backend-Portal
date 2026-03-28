import mongoose from 'mongoose';

const heroCourseCardSchema = new mongoose.Schema({
  delivery: {
    type: String,
    required: true,
    trim: true,
    enum: ['Online', 'Offline'],
  },
  titleTop: {
    type: String,
    required: true,
    trim: true,
    maxlength: 32,
  },
  titleBottom: {
    type: String,
    required: true,
    trim: true,
    maxlength: 36,
  },
  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150,
  },
  button: {
    type: String,
    required: true,
    trim: true,
    maxlength: 20,
  },
  sequence: {
    type: Number,
    required: true,
    min: 1,
    default: 1,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
}, {
  collection: 'hero_course_cards',
  timestamps: true,
});

heroCourseCardSchema.index({ sequence: 1, createdAt: -1 });

const HeroCourseCard = mongoose.model('HeroCourseCard', heroCourseCardSchema);

export default HeroCourseCard;
