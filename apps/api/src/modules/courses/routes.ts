import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  apiErrorSchema,
  courseIdParamsSchema,
  courseListEntrySchema,
  courseListSchema,
  coursePathQuerySchema,
  coursePathSchema,
  emptyBodySchema,
  emptyQuerySchema,
  practiceModeListSchema,
  practiceModeParamsSchema,
  practiceModeSessionSchema,
} from '@manabi/core';
import { AppError } from '../../errors';
import { requireAuth, scopedUserId } from '../auth/guard';
import { listPracticeModes, startPracticeModeSession } from '../lessons/service';
import * as courses from './service';

const errors = {
  400: apiErrorSchema,
  401: apiErrorSchema,
  403: apiErrorSchema,
  404: apiErrorSchema,
};

/** Course list, enrollment and the learning path (SDD section 8). */
export const coursesRoutes: FastifyPluginAsyncZod = async (app) => {
  // FR-023
  app.get(
    '/courses',
    {
      schema: {
        summary:
          "Published courses (and drafts for admins), with the caller's enrollments and active course",
        tags: ['courses'],
        querystring: emptyQuerySchema,
        response: { 200: courseListSchema, ...errors },
      },
    },
    async (request) => courses.listCourses(app.db, requireAuth(request)),
  );

  // FR-023
  app.post(
    '/courses/:id/enroll',
    {
      schema: {
        summary: 'Enroll in a published course (once) and make it the active course',
        tags: ['courses'],
        querystring: emptyQuerySchema,
        params: courseIdParamsSchema,
        body: emptyBodySchema,
        response: { 200: courseListEntrySchema, ...errors },
      },
    },
    async (request) => courses.enroll(app.db, scopedUserId(request), request.params.id),
  );

  // FR-020, FR-021, FR-022
  app.get(
    '/courses/:id/path',
    {
      schema: {
        summary: "Sections, units and lessons in order with the caller's lesson states",
        description:
          'Learners see published units and lessons; `preview=true` (admins only) adds drafts.',
        tags: ['courses'],
        querystring: coursePathQuerySchema,
        params: courseIdParamsSchema,
        response: { 200: coursePathSchema, ...errors },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const preview = request.query.preview === 'true';
      if (preview && auth.user.role !== 'admin') {
        throw new AppError('forbidden', 'Previewing drafts needs an admin account');
      }
      return courses.getPath(
        app.db,
        auth.userId,
        request.params.id,
        preview,
        app.config.challengeMinSentences,
      );
    },
  );

  // FR-246
  app.get(
    '/courses/:id/practice-modes',
    {
      schema: {
        summary: "The practice modes the course's language plugin offers",
        description:
          "In the plugin's order; empty when the plugin has none. `beyond` says where the path " +
          'recommends a mode the caller has not reached; nothing is locked. 404 when the caller ' +
          'is not enrolled in the course.',
        tags: ['courses'],
        querystring: emptyQuerySchema,
        params: courseIdParamsSchema,
        response: { 200: practiceModeListSchema, ...errors },
      },
    },
    async (request) =>
      listPracticeModes(
        app.db,
        scopedUserId(request),
        request.params.id,
        app.config.challengeMinSentences,
      ),
  );
  // FR-246, FR-050
  app.post(
    '/courses/:id/practice-modes/:mode/session',
    {
      schema: {
        summary: 'Start a 10-exercise practice mode session, or resume the unexpired one',
        description:
          "Exercises the course's language plugin generates for the mode. Completed through " +
          'POST /lesson-sessions/:id/complete with drill XP; no review answers or path ' +
          'progress. A session is kept for 24 hours; starting again within that time returns ' +
          'it. 404 for an unknown mode or a course the caller is not enrolled in.',
        tags: ['courses'],
        params: practiceModeParamsSchema,
        querystring: emptyQuerySchema,
        body: emptyBodySchema,
        response: { 200: practiceModeSessionSchema, ...errors },
      },
    },
    async (request) =>
      startPracticeModeSession(
        app.db,
        scopedUserId(request),
        request.params.id,
        request.params.mode,
        app.config.challengeMinSentences,
      ),
  );
};
