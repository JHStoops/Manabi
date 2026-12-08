import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  apiErrorSchema,
  createStudyListRequestSchema,
  emptyBodySchema,
  emptyQuerySchema,
  renameStudyListRequestSchema,
  studyListDetailSchema,
  studyListIdParamsSchema,
  studyListItemParamsSchema,
  studyListListSchema,
  studyListSessionSchema,
  studyListSummarySchema,
  studyListsQuerySchema,
  z,
} from '@manabi/core';
import { scopedUserId } from '../auth/guard';
import { startStudyListSession } from '../lessons/service';
import * as lists from './service';

const noContent = z.null();
const errors = {
  400: apiErrorSchema,
  401: apiErrorSchema,
  403: apiErrorSchema,
  404: apiErrorSchema,
  409: apiErrorSchema,
};

// A learner's own study lists (FR-251, SDD section 8). Another learner's list is 404 (NFR-14).
export const studyListsRoutes: FastifyPluginAsyncZod = async (app) => {
  const tags = ['library'];

  app.get(
    '/study-lists',
    {
      schema: {
        summary: "The caller's study lists for a course, by name, with item and learned counts",
        tags,
        querystring: studyListsQuerySchema,
        response: { 200: studyListListSchema, ...errors },
      },
    },
    async (request) => lists.listStudyLists(app.db, scopedUserId(request), request.query.courseId),
  );

  app.post(
    '/study-lists',
    {
      schema: {
        summary: 'Create a study list in an enrolled course',
        description:
          '409 when not enrolled, when the caller already has a list of that name in the ' +
          'course, or at 50 lists per course.',
        tags,
        querystring: emptyQuerySchema,
        body: createStudyListRequestSchema,
        response: { 201: studyListSummarySchema, ...errors },
      },
    },
    async (request, reply) =>
      reply
        .status(201)
        .send(await lists.createStudyList(app.db, scopedUserId(request), request.body)),
  );

  app.get(
    '/study-lists/:id',
    {
      schema: {
        summary:
          "A study list's items with the caller's stages and where unlearned ones are taught",
        tags,
        params: studyListIdParamsSchema,
        querystring: emptyQuerySchema,
        response: { 200: studyListDetailSchema, ...errors },
      },
    },
    async (request) => lists.getStudyList(app.db, scopedUserId(request), request.params.id),
  );

  app.patch(
    '/study-lists/:id',
    {
      schema: {
        summary: 'Rename a study list',
        description: '409 when the caller already has a list of that name in the course.',
        tags,
        params: studyListIdParamsSchema,
        querystring: emptyQuerySchema,
        body: renameStudyListRequestSchema,
        response: { 200: studyListSummarySchema, ...errors },
      },
    },
    async (request) =>
      lists.renameStudyList(app.db, scopedUserId(request), request.params.id, request.body.name),
  );

  app.delete(
    '/study-lists/:id',
    {
      schema: {
        summary: 'Delete a study list with its items and its open practice session',
        tags,
        params: studyListIdParamsSchema,
        querystring: emptyQuerySchema,
        response: { 204: noContent, ...errors },
      },
    },
    async (request, reply) => {
      await lists.deleteStudyList(app.db, scopedUserId(request), request.params.id);
      return reply.status(204).send(null);
    },
  );

  app.put(
    '/study-lists/:id/items/:itemKey',
    {
      schema: {
        summary: "Add an item of the list's course to a study list (repeating it changes nothing)",
        description:
          "404 when the item is not an active item of the list's course; 409 at 2,000 items.",
        tags,
        params: studyListItemParamsSchema,
        querystring: emptyQuerySchema,
        body: emptyBodySchema,
        response: { 204: noContent, ...errors },
      },
    },
    async (request, reply) => {
      const { id, itemKey } = request.params;
      await lists.addStudyListItem(app.db, scopedUserId(request), id, itemKey);
      return reply.status(204).send(null);
    },
  );

  app.delete(
    '/study-lists/:id/items/:itemKey',
    {
      schema: {
        summary: 'Remove an item from a study list (removing one not there changes nothing)',
        tags,
        params: studyListItemParamsSchema,
        querystring: emptyQuerySchema,
        response: { 204: noContent, ...errors },
      },
    },
    async (request, reply) => {
      const { id, itemKey } = request.params;
      await lists.removeStudyListItem(app.db, scopedUserId(request), id, itemKey);
      return reply.status(204).send(null);
    },
  );

  // FR-251, FR-050
  app.post(
    '/study-lists/:id/practice',
    {
      schema: {
        summary:
          'Start a 10-exercise practice session on a study list, or resume the unexpired one',
        description:
          "Exercises on up to 5 of the list's learned items, due ones first; unlearned items " +
          'are never practised and no teaching cards are shown. Completed through ' +
          'POST /lesson-sessions/:id/complete with drill XP; answers on due items count as ' +
          'review answers. A session is kept for 24 hours; starting again within that time ' +
          'returns it. 409 when the list has no learned item to practise.',
        tags,
        params: studyListIdParamsSchema,
        querystring: emptyQuerySchema,
        body: emptyBodySchema,
        response: { 200: studyListSessionSchema, ...errors },
      },
    },
    async (request) => startStudyListSession(app.db, scopedUserId(request), request.params.id),
  );
};
