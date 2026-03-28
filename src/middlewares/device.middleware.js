import DeviceSession from '../models/deviceSession.model.js';

async function ensureSingleDevice(req, res, next) {
  try {
    const userId = req.user && (req.user._id || req.user.userId);
    const deviceId = req.deviceId || req.body?.deviceId;
    const ip = req.headers['x-forwarded-for'] || req.ip;
    const ua = req.headers['user-agent'];

    if (!userId || !deviceId) return next();

    await DeviceSession.updateMany(
      { userId, deviceId: { $ne: deviceId } },
      { active: false }
    );

    await DeviceSession.findOneAndUpdate(
      { userId, deviceId },
      {
        ip,
        userAgent: ua,
        active: true,
        lastSeenAt: new Date()
      },
      { upsert: true, new: true }
    );

    next();
  } catch (err) {
    next(err);
  }
}

async function verifyDeviceSession(req, res, next) {
  try {
    const userId = req.user && (req.user._id || req.user.userId);
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const deviceId = req.tokenDeviceId || req.headers['x-device-id'];

    if (!deviceId) {
      return res.status(401).json({ message: 'Device ID required' });
    }

    const session = await DeviceSession.findOne({
      userId,
      deviceId,
      active: true
    });

    if (!session) {
      return res.status(401).json({ message: 'Session invalidated' });
    }

    await DeviceSession.updateOne(
      { _id: session._id },
      { lastSeenAt: new Date() }
    );

    next();
  } catch (err) {
    next(err);
  }
}

export { ensureSingleDevice, verifyDeviceSession };