import Role from './role.model.js';
import PERMISSIONS from './permission.constants.js';

const defaultRoles = [
  {
    name: 'STUDENT',
    permissions: [],
  },
  {
    name: 'SUPER_ADMIN',
    permissions: Object.values(PERMISSIONS),
  },
  {
    name: 'ACCOUNTANT',
    permissions: [
      PERMISSIONS.VIEW_PAYMENTS,
      PERMISSIONS.DOWNLOAD_RECEIPTS,
      PERMISSIONS.VIEW_ENROLLMENTS,
      PERMISSIONS.MANAGE_RESUME_BUILDER,
    ],
  },
  {
    name: 'COURSE_ADMIN',
    permissions: [
      PERMISSIONS.MANAGE_COURSES,
      PERMISSIONS.VIEW_ENROLLMENTS,
      PERMISSIONS.GENERATE_CERTIFICATE,
    ],
  },
  {
    name: 'SUPPORT',
    permissions: [
      PERMISSIONS.MANAGE_LEADS,
      PERMISSIONS.MANAGE_RESUME_BUILDER,
      PERMISSIONS.VIEW_ENROLLMENTS,
      PERMISSIONS.VIEW_ANALYTICS,
    ],
  },
];

async function seedRoles() {
  try {
    for (const roleDef of defaultRoles) {
      const existing = await Role.findOne({ name: roleDef.name });
      if (!existing) {
        await Role.create(roleDef);
        console.log(`Seeded role: ${roleDef.name}`);
        continue;
      }

      // Ensure role has at least the required permissions (safe, non-destructive)
      const merged = Array.from(new Set([...(existing.permissions || []), ...(roleDef.permissions || [])]));
      const equal = merged.length === (existing.permissions || []).length && merged.every(p => (existing.permissions || []).includes(p));
      if (!equal) {
        existing.permissions = merged;
        await existing.save();
        console.log(`Updated permissions for role: ${roleDef.name}`);
      } else {
        console.log(`Role exists and is up-to-date: ${roleDef.name}`);
      }
    }
    console.log('Role seeding finished.');
  } catch (err) {
    console.error('Error seeding roles:', err);
    throw err;
  }
}
export { seedRoles, defaultRoles };

// If executed directly, attempt to run (requires DB connection to be established by caller)
if (typeof process !== 'undefined' && process.argv && process.argv[1] && process.argv[1].includes('role.seeder.js')) {
  console.log('This seeder is intended to be called from application startup after DB connection.');
}
