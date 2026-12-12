import { closeLastWeek } from '../modules/social/service';
import { defineJob } from './define';

/**
 * FR-181, #415: closes the week that ended Sunday 23:59 (server time zone) by storing final ranks;
 * the top three are the profile badges. closeLastWeek waits 5 minutes past Monday 00:00, so the
 * Monday 01:00 run closes it. Runs hourly because pg-boss skips a cron run more than ~60 s late: if
 * the worker was down at 01:00, the next hourly run in that week closes it. Idempotent per week,
 * so the other runs write nothing.
 */
export const closeWeekJob = defineJob<Record<string, never>>({
  name: 'close-week',
  cron: '0 * * * *',
  queue: { retryLimit: 3, retryDelay: 300, expireInSeconds: 15 * 60 },
  handler: async (_data, { db, log }) => {
    const written = await closeLastWeek(db);
    log.info({ job: 'close-week', written }, 'closed week');
    return written;
  },
});
