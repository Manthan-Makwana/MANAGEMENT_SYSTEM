import bcrypt from 'bcrypt';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { Group } from '../src/models/Group.js';
import { Role } from '../src/models/Role.js';
import { User } from '../src/models/User.js';
import { ensureDefaultRoles } from '../src/services/roleService.js';
import { generateUniqueUserId } from '../src/services/userService.js';
import { generateRandomToken } from '../src/utils/helpers.js';

async function main() {
  if (!process.argv.includes('--confirm')) {
    console.log(
      'Development seed script skipped. Pass --confirm to create sample test records in your development database.',
    );
    return;
  }

  await connectDatabase();
  await ensureDefaultRoles();

  const [adminRole, managerRole, userRole] = await Promise.all([
    Role.findOne({ name: 'Admin' }),
    Role.findOne({ name: 'Manager' }),
    Role.findOne({ name: 'User' }),
  ]);

  if (!adminRole || !managerRole || !userRole) {
    throw new Error('Required system roles are missing.');
  }

  const samples = [
    {
      firstName: 'Elena',
      lastName: 'Rostova',
      email: 'elena.rostova@usernex.dev',
      username: 'elena.rostova',
      department: 'Security Operations',
      roleId: adminRole._id,
      status: 'Active' as const,
    },
    {
      firstName: 'Marcus',
      lastName: 'Vance',
      email: 'marcus.vance@usernex.dev',
      username: 'marcus.vance',
      department: 'Platform Engineering',
      roleId: managerRole._id,
      status: 'Active' as const,
    },
    {
      firstName: 'Priya',
      lastName: 'Nair',
      email: 'priya.nair@usernex.dev',
      username: 'priya.nair',
      department: 'Product Design',
      roleId: userRole._id,
      status: 'Pending' as const,
    },
  ];

  const passwordHash = await bcrypt.hash(generateRandomToken(16), env.BCRYPT_ROUNDS);
  let created = 0;

  for (const item of samples) {
    const exists = await User.exists({ email: item.email });
    if (exists) continue;

    await User.create({
      userId: await generateUniqueUserId(),
      ...item,
      passwordHash,
      emailVerified: item.status === 'Active',
    });
    created += 1;
  }

  const anyAdmin = await User.findOne({ roleId: adminRole._id });
  if (anyAdmin) {
    const existingGroup = await Group.exists({ name: 'Platform Engineering' });
    if (!existingGroup) {
      await Group.create({
        name: 'Platform Engineering',
        description: 'Core infrastructure and identity engineering team',
        createdBy: anyAdmin._id,
      });
    }
  }

  console.log(`Development seed complete: ${created} sample user(s) created.`);
  await disconnectDatabase();
}

main().catch(async (err) => {
  console.error('seed:dev failed:', err.message);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
