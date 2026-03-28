import mongoose from 'mongoose';

const DeviceSessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  deviceId: {
    type: String,
    required: true,
    index: true
  },

  deviceName: {
    type: String
  },

  ip: {
    type: String
  },

  userAgent: {
    type: String
  },

  source: {
    type: String,
    default: 'web'
  },

  active: {
    type: Boolean,
    default: true
  },

  createdAt: {
    type: Date,
    default: Date.now
  },

  lastSeenAt: {
    type: Date,
    default: Date.now,
    index: true
  }
});

DeviceSessionSchema.index({ userId: 1, deviceId: 1 }, { unique: true });

// Auto delete after 30 days
DeviceSessionSchema.index({ lastSeenAt: 1 }, { expireAfterSeconds: 2592000 });

export default mongoose.model('DeviceSession', DeviceSessionSchema);