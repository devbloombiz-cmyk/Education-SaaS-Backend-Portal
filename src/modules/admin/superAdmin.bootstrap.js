import { connectDB, disconnectDB } from '../../config/db.js';
import Role from '../role/role.model.js';
import User from '../user/user.schema.js';

const bootstrapSuperAdmin = async () => {
  const mobile = (process.env.SUPER_ADMIN_MOBILE || '').trim();
  const email = (process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const name = (process.env.SUPER_ADMIN_NAME || 'Super Admin').trim();

  if (!/^[0-9]{10}$/.test(mobile)) {
    throw new Error('SUPER_ADMIN_MOBILE must be a valid 10-digit mobile number');
  }

  await connectDB();

  const superAdminRole = await Role.findOne({ name: 'SUPER_ADMIN' });
  if (!superAdminRole) {
    throw new Error('SUPER_ADMIN role not found. Start server once to run role seeder first.');
  }

  const existingAdmins = await User.countDocuments({ role: superAdminRole._id });
  if (existingAdmins >= 2) {
    throw new Error('SUPER_ADMIN limit reached (max 2).');
  }

  const existingUser = await User.findOne({ mobile });
  if (existingUser) {
    if (String(existingUser.role) !== String(superAdminRole._id)) {
      throw new Error('User with this mobile already exists with a different role.');
    }

    console.log('SUPER_ADMIN already exists for this mobile.');
    return;
  }

  const payload = {
    mobile,
    role: superAdminRole._id,
    name,
    isVerified: true,
    isActive: true,
  };

  if (email) {
    payload.email = email;
  }

  const created = await User.create(payload);
  console.log(`SUPER_ADMIN created: ${created._id}`);
};

bootstrapSuperAdmin()
  .then(async () => {
    await disconnectDB();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error('Failed to bootstrap SUPER_ADMIN:', error.message);
    await disconnectDB();
    process.exit(1);
  });
