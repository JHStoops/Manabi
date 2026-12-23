import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { achievementsRoutes } from './achievements/routes';
import { adminRoutes } from './admin/routes';
import { authRoutes } from './auth/routes';
import { componentsRoutes } from './components/routes';
import { lessonEditorRoutes } from './authoring/lessonEditorRoutes';
import { authoringRoutes } from './authoring/routes';
import { itemsRoutes } from './authoring/itemsRoutes';
import { sentencesRoutes } from './authoring/sentencesRoutes';
import { wordListsRoutes } from './authoring/wordListsRoutes';
import { coursesRoutes } from './courses/routes';
import { dictionaryRoutes } from './dictionary/routes';
import { healthRoutes } from './health/routes';
import { importsRoutes } from './imports/routes';
import { lessonsRoutes } from './lessons/routes';
import { libraryRoutes } from './library/routes';
import { mediaRoutes } from './media/routes';
import { reportsRoutes } from './reports/routes';
import { reviewsRoutes } from './reviews/routes';
import { socialRoutes } from './social/routes';
import { statsRoutes } from './stats/routes';
import { storiesRoutes } from './stories/routes';
import { studyListsRoutes } from './study-lists/routes';
import { topicsRoutes } from './topics/routes';

/**
 * Every feature module's routes, registered under /api/v1 by `buildApp`. Each module folder has
 * routes.ts (HTTP and Zod validation, no SQL), service.ts (business rules, transactions) and
 * queries.ts (all SQL).
 */
export const featureModules: readonly FastifyPluginAsyncZod[] = [
  healthRoutes,
  authRoutes,
  coursesRoutes,
  lessonsRoutes,
  statsRoutes,
  achievementsRoutes,
  reviewsRoutes,
  libraryRoutes,
  dictionaryRoutes,
  topicsRoutes,
  storiesRoutes,
  studyListsRoutes,
  componentsRoutes,
  socialRoutes,
  adminRoutes,
  authoringRoutes,
  wordListsRoutes,
  lessonEditorRoutes,
  itemsRoutes,
  sentencesRoutes,
  mediaRoutes,
  reportsRoutes,
  importsRoutes,
];
