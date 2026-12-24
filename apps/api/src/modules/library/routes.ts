import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  apiErrorSchema,
  defineRequestSchema,
  defineResultSchema,
  emptyQuerySchema,
  itemNoteRequestSchema,
  itemNoteSchema,
  learnedItemsQuerySchema,
  learnedItemsSchema,
  libraryItemDetailSchema,
  libraryItemKeyParamsSchema,
  libraryItemPageSchema,
  libraryItemsQuerySchema,
} from '@manabi/core';
import { requireAuth } from '../auth/guard';
import * as library from './service';

// Library endpoints (SDD section 8).
export const libraryRoutes: FastifyPluginAsyncZod = async (app) => {
  // FR-075, FR-092, FR-102
  app.get(
    '/items',
    {
      schema: {
        summary: "A course's items, filtered and searched, with the learner's stages",
        description:
          'Filters by type, level, stroke count, radical and stage band; `q` searches character, ' +
          'meaning, reading and pattern. Ordered oldest first; cursor paginated.',
        tags: ['library'],
        querystring: libraryItemsQuerySchema,
        response: {
          200: libraryItemPageSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
        },
      },
    },
    async (request) => library.listItems(app.db, requireAuth(request), request.query),
  );
  // FR-140
  app.get(
    '/items/learned',
    {
      schema: {
        summary: 'The caller\'s learned kanji in a course, for "learned" furigana',
        description:
          'Keys of the kanji items at stage 4 or above, the input of the plugin’s `annotate`.',
        tags: ['library'],
        querystring: learnedItemsQuerySchema,
        response: {
          200: learnedItemsSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
        },
      },
    },
    async (request) =>
      library.listLearnedItems(app.db, requireAuth(request), request.query.courseId),
  );
  // FR-070, FR-092
  app.get(
    '/items/:key',
    {
      schema: {
        summary: 'One item with the learner’s facets, linked items and example sentences',
        tags: ['library'],
        params: libraryItemKeyParamsSchema,
        querystring: emptyQuerySchema,
        response: {
          200: libraryItemDetailSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
        },
      },
    },
    async (request) => library.getItem(app.db, requireAuth(request), request.params.key),
  );
  // FR-076, NFR-14
  app.put(
    '/items/:key/note',
    {
      schema: {
        summary: "Save the caller's private note on an item",
        description: 'A blank body clears the note. Only the caller ever reads it back.',
        tags: ['library'],
        params: libraryItemKeyParamsSchema,
        querystring: emptyQuerySchema,
        body: itemNoteRequestSchema,
        response: {
          200: itemNoteSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
        },
      },
    },
    async (request) =>
      library.setNote(app.db, requireAuth(request), request.params.key, request.body),
  );
  // FR-093, DR-12 (#76)
  app.post(
    '/define',
    {
      schema: {
        summary: 'What the words and phrases of a text are, for tap-to-define',
        description:
          "Each tile's item (its linked item, else the word filed under its base form) and the " +
          "text's phrases, longest first. Items of visible courses of the plugin only; null " +
          'where none is known. Reads nothing per learner and writes nothing.',
        tags: ['library'],
        querystring: emptyQuerySchema,
        body: defineRequestSchema,
        response: {
          200: defineResultSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
        },
      },
    },
    async (request) => library.define(app.db, requireAuth(request), request.body),
  );
};
