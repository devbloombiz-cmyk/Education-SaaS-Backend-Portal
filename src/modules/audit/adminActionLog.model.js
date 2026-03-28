import mongoose from 'mongoose';

const adminActionLogSchema = new mongoose.Schema({
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  action: {
    type: String,
    required: true,
  },
  resource: {
    type: String,
    default: null,
  },
  ipAddress: {
    type: String,
    default: null,
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
}, {
  collection: 'admin_action_logs',
  timestamps: false,
});

adminActionLogSchema.index({ adminId: 1, action: 1, timestamp: -1 });
export default mongoose.model('AdminActionLog', adminActionLogSchema);
