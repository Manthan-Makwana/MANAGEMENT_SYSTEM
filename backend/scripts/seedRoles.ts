import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { ensureDefaultRoles } from '../src/services/roleService.js';
import { getSystemSettings } from '../src/services/settingsService.js';

async function main() {
  await connectDatabase();
  await ensureDefaultRoles();
  await getSystemSettings();
  console.log('Default system roles and global settings initialized.');
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('Failed to seed roles:', err.message);
  process.exit(1);
});
