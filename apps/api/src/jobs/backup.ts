import { loadConfig } from '../config';
import { writeDump } from '../modules/admin/backup';
import { defineJob } from './define';

/** FR-202: "back up now", a database dump into DUMPS_DIR; sent on demand (no schedule). */
export const backupJob = defineJob({
  name: 'backup',
  // An admin sees a failure as an unchanged last backup time and can press the button again.
  queue: { retryLimit: 0 },
  handler: async (_data, { log }) => {
    const { databaseUrl, dumpsDir } = loadConfig();
    const file = await writeDump(databaseUrl, dumpsDir);
    log.info({ job: 'backup', file }, 'database dump written');
    return { file };
  },
});
