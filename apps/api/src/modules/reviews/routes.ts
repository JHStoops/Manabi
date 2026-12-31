import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  apiErrorSchema,
  emptyBodySchema,
  emptyQuerySchema,
  idempotencyHeadersSchema,
  itemProgressRequestSchema,
  itemProgressResultSchema,
  libraryItemKeyParamsSchema,
  reviewAnswerRequestSchema,
  reviewAnswerResultSchema,
  reviewSessionIdParamsSchema,
  reviewScopeQuerySchema,
  reviewSessionSchema,
  reviewSummarySchema,
} from '@manabi/core';
import { scopedUserId } from '../auth/guard';
import * as reviews from './service';

// Review endpoints (SDD section 8).
export const reviewsRoutes: FastifyPluginAsyncZod = async (app) => {
  // FR-113
  app.get(
    '/reviews/summary',
    {
      schema: {
        summary: 'Items due now, a 7-day forecast and the daily caps',
        description:
          'Also what the daily review cap leaves today, whether the new-item cap is reached (a ' +
          'notice only) and whether more than 150 are due, so the path suggests reviewing first.',
        tags: ['reviews'],
        querystring: reviewScopeQuerySchema,
        response: { 200: reviewSummarySchema, 400: apiErrorSchema, 401: apiErrorSchema },
      },
    },
    async (request) => reviews.getSummary(app.db, scopedUserId(request), request.query.courseId),
  );
  // FR-114, NFR-02
  app.post(
    '/reviews/sessions',
    {
      schema: {
        summary: 'Start a review session, or resume the unexpired one',
        description:
          'Up to 20 due items, oldest due first, with one exercise per due facet, and no more ' +
          'than the daily review cap leaves. A session is kept for 24 hours; starting again ' +
          "within that time returns it. 409 when nothing is due or today's cap is reached.",
        tags: ['reviews'],
        querystring: reviewScopeQuerySchema,
        body: emptyBodySchema,
        response: {
          200: reviewSessionSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          409: apiErrorSchema,
        },
      },
    },
    async (request) => reviews.startSession(app.db, scopedUserId(request), request.query.courseId),
  );
  // FR-112, FR-114, FR-117, NFR-20
  app.post(
    '/review-sessions/:id/answers',
    {
      schema: {
        summary: 'Answer one review exercise',
        description:
          'Re-grades the response (both attempts) on the server and saves it in one transaction. ' +
          'A wrong answer queues the exercise again at the end until it is right; only the first ' +
          'answer counts. ' +
          "Once all of an item's facets in the session are answered, the item moves up a stage " +
          'if all were right, or down if any was wrong. A retry with the same Idempotency-Key ' +
          'returns the first response, also after that answer finished the session.',
        tags: ['reviews'],
        querystring: emptyQuerySchema,
        params: reviewSessionIdParamsSchema,
        headers: idempotencyHeadersSchema,
        body: reviewAnswerRequestSchema,
        response: {
          200: reviewAnswerResultSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
          409: apiErrorSchema,
        },
      },
    },
    async (request) =>
      reviews.answer(
        app.db,
        scopedUserId(request),
        request.params.id,
        request.body,
        app.config.srsIntervalHours,
        undefined,
        request.headers['idempotency-key'],
      ),
  );
  // FR-116
  app.patch(
    '/items/:key/progress',
    {
      schema: {
        summary: 'Send an item back to stage 1, or retire it',
        description:
          'Moves every facet of the item together and logs the change in the review log. 404 ' +
          "when the item is not in the learner's reviews.",
        tags: ['reviews'],
        querystring: emptyQuerySchema,
        params: libraryItemKeyParamsSchema,
        body: itemProgressRequestSchema,
        response: {
          200: itemProgressResultSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
        },
      },
    },
    async (request) =>
      reviews.setItemProgress(
        app.db,
        scopedUserId(request),
        request.params.key,
        request.body,
        app.config.srsIntervalHours,
      ),
  );
};
