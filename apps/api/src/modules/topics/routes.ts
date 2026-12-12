import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  apiErrorSchema,
  emptyBodySchema,
  emptyQuerySchema,
  topicDetailSchema,
  topicKeyParamsSchema,
  topicListSchema,
  topicSessionSchema,
} from '@manabi/core';
import { scopedUserId } from '../auth/guard';
import { startTopicSession } from '../lessons/service';
import * as topics from './service';

// Study by topic endpoints (FR-245, SDD section 8).
export const topicsRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    '/topics',
    {
      schema: {
        summary: "The topics of the caller's enrolled courses, with learned and total words",
        tags: ['library'],
        querystring: emptyQuerySchema,
        response: { 200: topicListSchema, 400: apiErrorSchema, 401: apiErrorSchema },
      },
    },
    async (request) => topics.listTopics(app.db, scopedUserId(request)),
  );
  app.get(
    '/topics/:key',
    {
      schema: {
        summary: "A topic's words with the caller's stages",
        description: '404 when the topic is not in a course the caller is enrolled in.',
        tags: ['library'],
        params: topicKeyParamsSchema,
        querystring: emptyQuerySchema,
        response: {
          200: topicDetailSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
        },
      },
    },
    async (request) => topics.getTopic(app.db, scopedUserId(request), request.params.key),
  );
  // FR-245, FR-050
  app.post(
    '/topics/:key/session',
    {
      schema: {
        summary: 'Start a 10-exercise practice session on a topic, or resume the unexpired one',
        description:
          "Exercises on up to 5 of the topic's taught words, due ones first. Words the caller " +
          'has not learned yet are not locked: each gets its teaching card first, and `beyond` ' +
          'says where the path teaches the first of them. Completed through ' +
          'POST /lesson-sessions/:id/complete with drill XP; answers on due items count as ' +
          'review answers. A session is kept for 24 hours; starting again within that time ' +
          "returns it. 404 for a topic outside the caller's courses. 409 when no word of the topic is taught yet.",
        tags: ['library'],
        params: topicKeyParamsSchema,
        querystring: emptyQuerySchema,
        body: emptyBodySchema,
        response: {
          200: topicSessionSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
          409: apiErrorSchema,
        },
      },
    },
    async (request) => startTopicSession(app.db, scopedUserId(request), request.params.key),
  );
};
