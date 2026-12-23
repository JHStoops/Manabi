import type { AnyJobDefinition } from './define';
import { backupJob } from './backup';
import { closeWeekJob } from './closeWeek';
import { importJmdictJob } from './importJmdict';
import { importKanjidic2Job } from './importKanjidic2';
import { importKanjiVgJob } from './importKanjiVg';
import { importLevelListsJob } from './importLevelLists';
import { importTatoebaJob } from './importTatoeba';
import { importWiktionaryJob } from './importWiktionary';
import { purgeExpiredJob } from './purgeExpired';
import { settleStreaksJob } from './settleStreaks';

/**
 * Every background job the worker runs. Imports, streak and leaderboard jobs are added here as
 * their issues land. Audio is not a job: the API generates a clip on first play.
 */
export const allJobs: readonly AnyJobDefinition[] = [
  purgeExpiredJob,
  settleStreaksJob,
  closeWeekJob,
  importKanjidic2Job,
  importLevelListsJob,
  importJmdictJob,
  importKanjiVgJob,
  importTatoebaJob,
  importWiktionaryJob,
  backupJob,
];
