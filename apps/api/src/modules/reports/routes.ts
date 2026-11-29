import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  acceptReportRequestSchema,
  answerReportPageSchema,
  answerReportReceiptSchema,
  answerReportSchema,
  answerReportsQuerySchema,
  apiErrorSchema,
  authoringIdParamsSchema,
  createAnswerReportRequestSchema,
  emptyBodySchema,
  emptyQuerySchema,
  pinsToReviewSchema,
} from '@manabi/core';
import { scopedUserId } from '../auth/guard';
import * as reports from './service';

const errors = {
  400: apiErrorSchema,
  401: apiErrorSchema,
  403: apiErrorSchema,
  404: apiErrorSchema,
  409: apiErrorSchema,
};

/**
 * FR-054, FR-229: answer reports. Any signed-in learner files one; the auth guard requires the
 * admin role for everything under /authoring (FR-006), so only an admin lists and resolves them.
 */
export const reportsRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post(
    '/answer-reports',
    {
      schema: {
        summary: 'Report an answer that should be accepted',
        description:
          'Names the exercise by the session it was played in and its type and payload as ' +
          'served; the server reports its own copy. Only exercises with an accept list, and only ' +
          'answers graded wrong. Filing the same open report again returns it with 200.',
        tags: ['reports'],
        querystring: emptyQuerySchema,
        body: createAnswerReportRequestSchema,
        response: { 200: answerReportReceiptSchema, 201: answerReportReceiptSchema, ...errors },
      },
    },
    async (request, reply) => {
      const { report, created } = await reports.fileReport(
        app.db,
        scopedUserId(request),
        request.body,
      );
      return reply.status(created ? 201 : 200).send(report);
    },
  );

  app.get(
    '/authoring/reports',
    {
      schema: {
        summary: 'Answer reports of a status (open by default), oldest first',
        tags: ['authoring'],
        querystring: answerReportsQuerySchema,
        response: { 200: answerReportPageSchema, ...errors },
      },
    },
    async (request) => reports.listReports(app.db, request.query),
  );

  app.post(
    '/authoring/reports/:id/accept',
    {
      schema: {
        summary: "Accept a report: add its answer to the item's or the exercise's accepted answers",
        description:
          "`scope` is one of the report's `acceptScopes` (default: its first). `item` adds the " +
          "answer to the item's also-accepted answers for the facet asked (FR-229). `exercise` " +
          'adds it to the accept list; a generated exercise is pinned first (into the lesson it ' +
          'was played in, or at item level for reviews and test-outs), so the list persists.',
        tags: ['authoring'],
        querystring: emptyQuerySchema,
        params: authoringIdParamsSchema,
        body: acceptReportRequestSchema,
        response: { 200: answerReportSchema, ...errors },
      },
    },
    async (request) =>
      reports.acceptReport(app.db, scopedUserId(request), request.params.id, request.body.scope),
  );

  app.post(
    '/authoring/reports/:id/dismiss',
    {
      schema: {
        summary: 'Dismiss a report; the exercise is unchanged',
        tags: ['authoring'],
        querystring: emptyQuerySchema,
        params: authoringIdParamsSchema,
        body: emptyBodySchema,
        response: { 200: answerReportSchema, ...errors },
      },
    },
    async (request) => reports.dismissReport(app.db, scopedUserId(request), request.params.id),
  );

  app.get(
    '/authoring/pins/review',
    {
      schema: {
        summary: 'Report pins listed for review when they moved to the new model (#305)',
        description:
          'Pins that could not move without losing something, each with why (`reason`). Keep ' +
          'one with `POST /authoring/pins/:id/keep` (not a `no_sentence` one), or remove it ' +
          'with the lesson or item exercise delete.',
        tags: ['authoring'],
        querystring: emptyQuerySchema,
        response: { 200: pinsToReviewSchema, ...errors },
      },
    },
    async () => reports.listPinsToReview(app.db),
  );

  app.post(
    '/authoring/pins/:id/keep',
    {
      schema: {
        summary: 'Keep a pin listed for review; it leaves the list (#305)',
        tags: ['authoring'],
        querystring: emptyQuerySchema,
        params: authoringIdParamsSchema,
        body: emptyBodySchema,
        response: { 200: pinsToReviewSchema, ...errors },
      },
    },
    async (request) => reports.keepPin(app.db, request.params.id),
  );
};
