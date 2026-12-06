import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { startRetentionCleanupJob, stopRetentionCleanupJob } from './jobs/retentionJob.js';
import { ensureDefaultRoles } from './services/roleService.js';
import { getSystemSettings } from './services/settingsService.js';

async function bootstrap() {
  try {
    await connectDatabase();
    await ensureDefaultRoles();
    await getSystemSettings();
    startRetentionCleanupJob();

    const app = createApp();
    const server = app.listen(env.PORT, () => {
      logger.info(`UserNex API server listening on port ${env.PORT} (${env.NODE_ENV})`);
    });

    const shutdown = async (signal: string) => {
      logger.info({ signal }, 'Graceful shutdown initiated');
      stopRetentionCleanupJob();
      server.close(async () => {
        await disconnectDatabase();
        logger.info('Server and database closed cleanly');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => void shutdown('SIGINT'));
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Failed to start UserNex backend server');
    process.exit(1);
  }
}

void bootstrap();
