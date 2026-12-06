import { logger } from '../config/logger.js';
import { purgeExpiredDeletedUsers } from '../services/trashService.js';

let timer: NodeJS.Timeout | null = null;

export function startRetentionCleanupJob(): void {
  if (timer) return;

  // Run every 6 hours to purge accounts past configured retention window
  const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
  timer = setInterval(async () => {
    try {
      await purgeExpiredDeletedUsers();
    } catch (err) {
      logger.warn({ err: (err as Error).message }, 'Scheduled retention purge encountered an error');
    }
  }, SIX_HOURS_MS);
  timer.unref();
}

export function stopRetentionCleanupJob(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
