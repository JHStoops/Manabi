import { importCommittedJobSchema } from '@manabi/core';
import { importWiktionary } from '../modules/imports/service';
import { defineJob } from './define';

/** FR-226, #525: vocabulary import from Wiktionary, sent on demand. Re-running is harmless. */
export const importWiktionaryJob = defineJob<{ courseKey: string }>({
  name: 'import-wiktionary',
  // A failed import is already recorded in import_runs; retrying would only add failed rows.
  queue: { retryLimit: 0 },
  handler: async (data, { db, log }) => {
    const { courseKey } = importCommittedJobSchema.parse(data);
    const summary = await importWiktionary(db, { courseKey });
    log.info({ job: 'import-wiktionary', ...summary }, 'imported the Wiktionary vocabulary');
    return summary;
  },
});
