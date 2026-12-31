import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  apiErrorSchema,
  courseIdParamsSchema,
  courseLevelsSchema,
  courseListEntrySchema,
  courseListSchema,
  coursePathQuerySchema,
  coursePathSchema,
  emptyBodySchema,
  emptyQuerySchema,
  listeningSessionSchema,
  listeningStartSchema,
  practiceModeListSchema,
  practiceModeParamsSchema,
  practiceModeSessionSchema,
  practiceModeStartSchema,
} from '@manabi/core';
import { AppError } from '../../errors';
import { requireAuth, scopedUserId } from '../auth/guard';
import {
  listPracticeModes,
  startListeningSession,
  startPracticeModeSession,
} from '../lessons/service';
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
    async (request) =>
      courses.listCourses(app.db, requireAuth(request), app.config.disabledLanguages),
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
    async (request) =>
      courses.enroll(
        app.db,
        scopedUserId(request),
        request.params.id,
        app.config.disabledLanguages,
      ),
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

  // FR-091, FR-254
  app.get(
    '/courses/:id/levels',
    {
      schema: {
        summary: "The levels of the caller's path in order, and the one they are on",
        description:
          'For pickers and filters that need no lessons. `current` is the level of the first ' +
          'section not completed, or of the last one; null for a course without published lessons.',
        tags: ['courses'],
        querystring: emptyQuerySchema,
        params: courseIdParamsSchema,
        response: { 200: courseLevelsSchema, ...errors },
      },
    },
    async (request) => courses.getLevels(app.db, scopedUserId(request), request.params.id),
  );

  // FR-246, FR-249
  app.get(
    '/courses/:id/practice-modes',
    {
      schema: {
        summary: "The practice modes the course's language plugin offers",
        description:
          "In the plugin's order; empty when the plugin has none. `beyond` says where the path " +
          'recommends a mode the caller has not reached; nothing is locked. `options` (FR-249) ' +
          'are what the caller may pick before starting, each `learned` when the caller has ' +
          'learned what teaches it. 404 when the caller is not enrolled in the course.',
        tags: ['courses'],
        querystring: emptyQuerySchema,
        params: courseIdParamsSchema,
        response: { 200: practiceModeListSchema, ...errors },
      },
    },
    async (request) => listPracticeModes(app.db, scopedUserId(request), request.params.id),
  );
  // FR-246, FR-249, FR-050
  app.post(
    '/courses/:id/practice-modes/:mode/session',
    {
      schema: {
        summary: 'Start a practice mode session, or resume the unexpired one',
        description:
          "Exercises the course's language plugin generates for the mode: 10, unless the mode says " +
          'otherwise or practises learned items and there are fewer (FR-266). Completed through ' +
          'POST /lesson-sessions/:id/complete with drill XP; no review answers or path ' +
          'progress. A session is kept for 24 hours; starting again within that time with the ' +
          'same `options` returns it. A mode with options (FR-249) needs `options`, the picked ' +
          'option ids; a mode without takes none (400 otherwise, and for unknown ids). 404 for ' +
          'an unknown mode or a course the caller is not enrolled in. 409 when nothing the ' +
          'learner has learned suits the mode (FR-266).',
        tags: ['courses'],
        params: practiceModeParamsSchema,
        querystring: emptyQuerySchema,
        body: practiceModeStartSchema,
        response: { 200: practiceModeSessionSchema, ...errors, 409: apiErrorSchema },
      },
    },
    async (request) =>
      startPracticeModeSession(
        app.db,
        scopedUserId(request),
        request.params.id,
        request.params.mode,
        request.body,
      ),
  );
  // FR-254, FR-050
  app.post(
    '/courses/:id/listening-session',
    {
      schema: {
        summary: 'Start a 10-exercise listening practice session, or resume the unexpired one',
        description:
          'Listen-and-choose (EX-07) and dictation (EX-08) exercises on up to 5 words first ' +
          'taught in the picked section `levels`, learned ones first, text hidden until ' +
          'answered. Nothing is locked: a word not learned yet gets its teaching card first, ' +
          'and `beyond` says where the path teaches the first of them. Completed through POST ' +
          '/lesson-sessions/:id/complete with drill XP; answers on due items count as review ' +
          'answers, and no review entries or path progress are written. A session is kept for ' +
          '24 hours; starting again within that time with the same levels returns it. 400 for ' +
          'unknown levels; 404 when the caller is not enrolled; 409 when no word of the levels ' +
          'can be heard yet.',
        tags: ['courses'],
        params: courseIdParamsSchema,
        querystring: emptyQuerySchema,
        body: listeningStartSchema,
        response: { 200: listeningSessionSchema, ...errors, 409: apiErrorSchema },
      },
    },
    async (request) =>
      startListeningSession(app.db, scopedUserId(request), request.params.id, request.body),
  );
};
