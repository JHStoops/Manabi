import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  apiErrorSchema,
  completionResponseSchema,
  drillSessionSchema,
  emptyBodySchema,
  emptyQuerySchema,
  idempotencyHeadersSchema,
  lessonCompletionRequestSchema,
  lessonOrChallengeCompletionSchema,
  lessonIdParamsSchema,
  lessonSessionIdParamsSchema,
  lessonSessionSchema,
  libraryItemKeyParamsSchema,
  sessionAnswerParamsSchema,
  testOutCompletionRequestSchema,
  sectionIdParamsSchema,
  sectionTestOutSessionSchema,
  testOutSessionSchema,
  unitOrSectionTestOutCompletionSchema,
  unitChallengeSessionSchema,
  unitIdParamsSchema,
} from '@manabi/core';
import { scopedUserId } from '../auth/guard';
import * as lessons from './service';

// Lesson, unit test-out, unit challenge and drill endpoints (SDD section 8).
export const lessonsRoutes: FastifyPluginAsyncZod = async (app) => {
  // FR-041, FR-048, FR-050, FR-056
  app.post(
    '/lessons/:id/sessions',
    {
      schema: {
        summary: 'Start a lesson session, or resume the unexpired one',
        description:
          'Teaching cards for the new items and refresher cards for earlier items, each placed ' +
          'before an exercise, then 10 to 15 exercises with payloads and accept lists. A session is kept for 24 hours; starting again within that time returns it.',
        tags: ['lessons'],
        querystring: emptyQuerySchema,
        params: lessonIdParamsSchema,
        body: emptyBodySchema,
        response: {
          200: lessonSessionSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          403: apiErrorSchema,
          404: apiErrorSchema,
          409: apiErrorSchema,
        },
      },
    },
    async (request) =>
      lessons.startSession(
        app.db,
        scopedUserId(request),
        request.params.id,
        {
          density: app.config.lessonCardDensity,
          maxStage: app.config.refresherMaxStage,
        },
        app.config.challengeMinSentences,
      ),
  );
  // FR-051, FR-052, FR-053, NFR-20
  app.post(
    '/lesson-sessions/:id/complete',
    {
      schema: {
        summary: 'Complete a lesson session',
        description:
          'Re-grades the responses on the server, then records lesson progress and awards XP in ' +
          'one transaction. A unit challenge session completes here too: 1.5 times lesson XP, ' +
          'and answers on due items count as review answers (FR-058). A drill completes here ' +
          'too, with drill XP only (FR-094), and a topic session with drill XP and due-item ' +
          'review answers (FR-245), and a practice mode session with drill XP only (FR-246). ' +
          'A retry with the same ' +
          'Idempotency-Key returns the first response.',
        tags: ['lessons'],
        querystring: emptyQuerySchema,
        params: lessonSessionIdParamsSchema,
        headers: idempotencyHeadersSchema,
        body: lessonCompletionRequestSchema,
        response: {
          200: lessonOrChallengeCompletionSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          403: apiErrorSchema,
          404: apiErrorSchema,
          409: apiErrorSchema,
        },
      },
    },
    async (request) =>
      lessons.completeSession(
        app.db,
        scopedUserId(request),
        request.params.id,
        request.body,
        request.headers['idempotency-key'],
        app.config.srsIntervalHours,
        app.config.challengeMinSentences,
      ),
  );
  // FR-024, FR-050
  app.post(
    '/units/:id/test-out',
    {
      schema: {
        summary: 'Start a unit test-out, or resume the unexpired one',
        description:
          "20 exercises drawn from the unit's items. Offered for an open unit that is not " +
          'finished. A session is kept for an hour after the last answer; starting again within ' +
          'that time returns it with the answers saved so far.',
        tags: ['lessons'],
        querystring: emptyQuerySchema,
        params: unitIdParamsSchema,
        body: emptyBodySchema,
        response: {
          200: testOutSessionSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          403: apiErrorSchema,
          404: apiErrorSchema,
          409: apiErrorSchema,
        },
      },
    },
    async (request) =>
      lessons.startTestOut(
        app.db,
        scopedUserId(request),
        request.params.id,
        app.config.challengeMinSentences,
      ),
  );
  // FR-259, FR-050
  app.post(
    '/sections/:id/test-out',
    {
      schema: {
        summary: 'Start a section test-out, or resume the unexpired one',
        description:
          "40 exercises drawn from the items of the section's units that are not finished. " +
          'Offered for an open section with at least two such units. A session is kept for an ' +
          'hour after the last answer; starting again within that time returns it with the ' +
          'answers saved so far.',
        tags: ['lessons'],
        querystring: emptyQuerySchema,
        params: sectionIdParamsSchema,
        body: emptyBodySchema,
        response: {
          200: sectionTestOutSessionSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          403: apiErrorSchema,
          404: apiErrorSchema,
          409: apiErrorSchema,
        },
      },
    },
    async (request) =>
      lessons.startSectionTestOut(
        app.db,
        scopedUserId(request),
        request.params.id,
        app.config.challengeMinSentences,
      ),
  );
  // FR-260
  app.put(
    '/test-out-sessions/:id/answers/:index',
    {
      schema: {
        summary: 'Save one answer of a unit or section test-out in progress',
        description:
          'Keeps the response to the exercise at this index, so starting the test-out again ' +
          'resumes after it. The first response saved for an exercise counts; a later one ' +
          'changes nothing.',
        tags: ['lessons'],
        querystring: emptyQuerySchema,
        params: sessionAnswerParamsSchema,
        body: completionResponseSchema,
        response: {
          204: z.null(),
          400: apiErrorSchema,
          401: apiErrorSchema,
          403: apiErrorSchema,
          404: apiErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id, index } = request.params;
      await lessons.saveAnswer(app.db, scopedUserId(request), 'testOut', id, index, request.body);
      return reply.status(204).send(null);
    },
  );
  // FR-262
  app.put(
    '/lesson-sessions/:id/answers/:index',
    {
      schema: {
        summary: 'Save one answer of a lesson, challenge or practice session in progress',
        description:
          'Keeps the response to the exercise at this index, so starting the session again ' +
          'resumes after it. The first response saved for an exercise counts; a later one ' +
          'changes nothing.',
        tags: ['lessons'],
        querystring: emptyQuerySchema,
        params: sessionAnswerParamsSchema,
        body: completionResponseSchema,
        response: {
          204: z.null(),
          400: apiErrorSchema,
          401: apiErrorSchema,
          403: apiErrorSchema,
          404: apiErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id, index } = request.params;
      await lessons.saveAnswer(app.db, scopedUserId(request), 'lesson', id, index, request.body);
      return reply.status(204).send(null);
    },
  );
  // FR-247, FR-131 (#394): a 503 tells the client to use the device voice instead (NFR-23).
  app.get(
    '/lesson-sessions/:id/audio/:index',
    {
      schema: {
        summary: 'Ogg Opus clip of a listening exercise about a generated value',
        description:
          'For values a practice mode made up (a price, a time), generated on first request. ' +
          'Items and sentences have GET /media/audio.',
        tags: ['media'],
        querystring: emptyQuerySchema,
        params: sessionAnswerParamsSchema,
        // The body is the Ogg file; Fastify sends a Buffer as is, unserialized.
        response: {
          200: z.unknown(),
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
          503: apiErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id, index } = request.params;
      const clip = await lessons.sessionClip(app.db, scopedUserId(request), id, index, {
        tts: app.tts,
        mediaDir: app.config.mediaDir,
        log: request.log,
      });
      // An exercise of a session never changes, so the browser need not ask again.
      return reply
        .header('cache-control', 'private, max-age=86400, immutable')
        .type('audio/ogg')
        .send(clip);
    },
  );
  // FR-024, FR-259, FR-021, FR-052, FR-053, NFR-20
  app.post(
    '/test-out-sessions/:id/complete',
    {
      schema: {
        summary: 'Complete a unit or section test-out',
        description:
          'Re-grades the responses on the server; an answer saved while playing counts over the ' +
          'one sent here. At 85% or better the unit, or each unit the ' +
          'section test-out covered, is finished and test-out XP is earned, in one transaction. A retry with the same Idempotency-Key returns ' +
          'the first response.',
        tags: ['lessons'],
        querystring: emptyQuerySchema,
        params: lessonSessionIdParamsSchema,
        headers: idempotencyHeadersSchema,
        body: testOutCompletionRequestSchema,
        response: {
          200: unitOrSectionTestOutCompletionSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          403: apiErrorSchema,
          404: apiErrorSchema,
          409: apiErrorSchema,
        },
      },
    },
    async (request) =>
      lessons.completeTestOut(
        app.db,
        scopedUserId(request),
        request.params.id,
        request.body,
        request.headers['idempotency-key'],
        app.config.srsIntervalHours,
        app.config.challengeMinSentences,
      ),
  );
  // FR-057, FR-050
  app.post(
    '/units/:id/challenge',
    {
      schema: {
        summary: 'Start a unit challenge, or resume the unexpired one',
        description:
          "10 to 15 exercises from the unit's challenge sentences (words up to the unit, grammar " +
          'one level above its section). Offered for a completed unit with enough of them. ' +
          'Completed through POST /lesson-sessions/:id/complete. A session is kept for 24 ' +
          'hours; starting again within that time returns it.',
        tags: ['lessons'],
        querystring: emptyQuerySchema,
        params: unitIdParamsSchema,
        body: emptyBodySchema,
        response: {
          200: unitChallengeSessionSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          403: apiErrorSchema,
          404: apiErrorSchema,
          409: apiErrorSchema,
        },
      },
    },
    async (request) =>
      lessons.startChallenge(
        app.db,
        scopedUserId(request),
        request.params.id,
        app.config.challengeMinSentences,
      ),
  );
  // FR-094, FR-050
  app.post(
    '/items/:key/drill',
    {
      schema: {
        summary: 'Start a 10-exercise drill on an item, or resume the unexpired one',
        description:
          "The item's review exercises, then its lesson type's generators. An item the learner " +
          'has not learned yet is not locked: the drill starts with its teaching card and ' +
          '`beyond` says where the path teaches it. Completed through ' +
          'POST /lesson-sessions/:id/complete. A session is kept for 24 hours; starting again ' +
          "within that time returns it. 404 for an item outside the learner's courses. 409 when no lesson teaches the item.",
        tags: ['library'],
        querystring: emptyQuerySchema,
        params: libraryItemKeyParamsSchema,
        body: emptyBodySchema,
        response: {
          200: drillSessionSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          403: apiErrorSchema,
          404: apiErrorSchema,
          409: apiErrorSchema,
        },
      },
    },
    async (request) => lessons.startDrill(app.db, scopedUserId(request), request.params.key),
  );
};
