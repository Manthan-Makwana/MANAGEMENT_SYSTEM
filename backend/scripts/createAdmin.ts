import readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import bcrypt from 'bcrypt';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { Role } from '../src/models/Role.js';
import { User } from '../src/models/User.js';
import { ensureDefaultRoles } from '../src/services/roleService.js';
import { generateUniqueUserId } from '../src/services/userService.js';
import { assertPasswordPolicy } from '../src/services/settingsService.js';

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return undefined;
}

async function main() {
  await connectDatabase();
  await ensureDefaultRoles();

  const superAdminRole = await Role.findOne({ name: 'Super Admin' });
  if (!superAdminRole) {
    throw new Error('Super Admin role could not be initialized');
  }

  let email = getArg('--email');
  let username = getArg('--username');
  let firstName = getArg('--firstName');
  let lastName = getArg('--lastName');
  let password = getArg('--password');

  if (!email || !username || !firstName || !lastName || !password) {
    const rl = readline.createInterface({ input, output });
    try {
      firstName = firstName || (await rl.question('First Name: '));
      lastName = lastName || (await rl.question('Last Name: '));
      email = email || (await rl.question('Email Address: '));
      username = username || (await rl.question('Username: '));
      password = password || (await rl.question('Password (min 8 chars, upper, digit, symbol): '));
    } finally {
      rl.close();
    }
  }

  if (!email || !username || !firstName || !lastName || !password) {
    throw new Error('All administrator fields are required.');
  }

  await assertPasswordPolicy(password);

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedUsername = username.trim().toLowerCase();

  const existing = await User.findOne({
    $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
  });
  if (existing) {
    throw new Error('An account with that email or username already exists.');
  }

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  const userId = await generateUniqueUserId();

  const admin = await User.create({
    userId,
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email: normalizedEmail,
    username: normalizedUsername,
    passwordHash,
    roleId: superAdminRole._id,
    status: 'Active',
    emailVerified: true,
    department: 'Administration',
  });

  console.log(`Super Admin provisioned successfully: ${admin.email} (${admin.userId})`);
  await disconnectDatabase();
}

main().catch(async (err) => {
  console.error('create-admin failed:', err.message);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
