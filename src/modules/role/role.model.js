import mongoose from 'mongoose';

const roleSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
  },
  permissions: {
    type: [String],
    required: true,
    default: [],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
}, {
  collection: 'roles',
  timestamps: false,
});

roleSchema.index({ name: 1 }, { unique: true });
export default mongoose.model('Role', roleSchema);
