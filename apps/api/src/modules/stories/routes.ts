import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  apiErrorSchema,
  emptyBodySchema,
  emptyQuerySchema,
  storyDetailSchema,
  storyKeyParamsSchema,
  storyListSchema,
  storyProgressRequestSchema,
  storyProgressSchema,
  storySessionSchema,
} from '@manabi/core';
import { scopedUserId } from '../auth/guard';
import { startStorySession } from '../lessons/service';
import * as stories from './service';

// Short stories endpoints (FR-253, SDD section 8).
export const storiesRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    '/stories',
    {
      schema: {
        summary: "The stories of the caller's enrolled courses, in path order",
        description:
          '`beyond` says where the path recommends a story the caller has not reached; nothing ' +
          'is locked.',
        tags: ['library'],
        querystring: emptyQuerySchema,
        response: { 200: storyListSchema, 400: apiErrorSchema, 401: apiErrorSchema },
      },
    },
    async (request) => stories.listStories(app.db, scopedUserId(request)),
  );
  app.get(
    '/stories/:key',
    {
      schema: {
        summary: "A story's sentences with tiles and translations, and the caller's position",
        description:
          '404 when the story is archived or not in a course the caller is enrolled in. ' +
          '`learnedKeys` are the keys of the story\'s items at stage 4 or above, for "learned" furigana.',
        tags: ['library'],
        params: storyKeyParamsSchema,
        querystring: emptyQuerySchema,
        response: {
          200: storyDetailSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
        },
      },
    },
    async (request) => stories.getStory(app.db, scopedUserId(request), request.params.key),
  );
  app.put(
    '/stories/:key/progress',
    {
      schema: {
        summary: 'Save how far the caller has read a story',
        description:
          "Keeps the furthest sentence count, at most the story's sentence count. Reading " +
          'adds no review entries or path progress.',
        tags: ['library'],
        params: storyKeyParamsSchema,
        querystring: emptyQuerySchema,
        body: storyProgressRequestSchema,
        response: {
          200: storyProgressSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
        },
      },
    },
    async (request) =>
      stories.saveProgress(
        app.db,
        scopedUserId(request),
        request.params.key,
        request.body.position,
      ),
  );
  // FR-253, FR-050
  app.post(
    '/stories/:key/session',
    {
      schema: {
        summary: "Start a story's comprehension questions, or resume the unexpired session",
        description:
          'One multiple-choice exercise per question. Completed through ' +
          'POST /lesson-sessions/:id/complete with drill XP; no review answers or path ' +
          'progress. A session is kept for 24 hours; starting again within that time returns ' +
          'it. 409 when the story has no questions.',
        tags: ['library'],
        params: storyKeyParamsSchema,
        querystring: emptyQuerySchema,
        body: emptyBodySchema,
        response: {
          200: storySessionSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
          409: apiErrorSchema,
        },
      },
    },
    async (request) => startStorySession(app.db, scopedUserId(request), request.params.key),
  );
};
