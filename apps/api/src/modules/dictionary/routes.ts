import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  apiErrorSchema,
  dictionaryEntryDetailSchema,
  dictionaryEntryParamsSchema,
  dictionaryEntryQuerySchema,
  dictionaryPageSchema,
  dictionaryQuerySchema,
} from '@manabi/core';
import { requireAuth } from '../auth/guard';
import * as dictionary from './service';

// Full dictionary endpoint (FR-263, FR-264, SDD section 8).
export const dictionaryRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    '/dictionary',
    {
      schema: {
        summary: 'Look up any word in the full dictionary, or list the words of a character',
        description:
          'Give `q` (a word, its reading or an English meaning) or `character`, not both. ' +
          "`words=common` (the default) keeps common words and the course's own words; `all` is " +
          'the full dictionary. Best matches first, then course words by level, then common ' +
          'words; a character leaves out the course words linked to it, which `GET /items/:key` lists. ' +
          '`item` is the course word an entry stands for, with its level. Cursor paginated.',
        tags: ['library'],
        querystring: dictionaryQuerySchema,
        response: {
          200: dictionaryPageSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
        },
      },
    },
    async (request) => dictionary.listDictionary(app.db, requireAuth(request), request.query),
  );

  app.get(
    '/dictionary/entries/:sourceId',
    {
      schema: {
        summary: 'One dictionary entry by its dataset id, with example sentences',
        description:
          'All its senses, and up to 5 sentences of the course that use the word, reviewed ' +
          'ones first. 404 when the course has no such entry.',
        tags: ['library'],
        params: dictionaryEntryParamsSchema,
        querystring: dictionaryEntryQuerySchema,
        response: {
          200: dictionaryEntryDetailSchema,
          400: apiErrorSchema,
          401: apiErrorSchema,
          404: apiErrorSchema,
        },
      },
    },
    async (request) =>
      dictionary.getEntry(
        app.db,
        requireAuth(request),
        request.query.courseId,
        request.params.sourceId,
      ),
  );
};
