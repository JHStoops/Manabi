import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  apiErrorSchema,
  characterPracticeListSchema,
  characterPracticeParamsSchema,
  characterPracticeSessionSchema,
  componentDetailSchema,
  componentListSchema,
  componentParamsSchema,
  componentSessionSchema,
  courseIdParamsSchema,
  emptyBodySchema,
  emptyQuerySchema,
} from '@manabi/core';
import { scopedUserId } from '../auth/guard';
import {
  listCharacterPractice,
  startCharacterPracticeSession,
  startComponentSession,
} from '../lessons/service';
import * as components from './service';

const errors = { 400: apiErrorSchema, 401: apiErrorSchema, 404: apiErrorSchema };

// Study kanji by component endpoints (FR-248, SDD section 8).
export const componentsRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    '/courses/:id/components',
    {
      schema: {
        summary: "The course's character components with at least 2 kanji, and learned counts",
        description:
          "Largest family first, each with the plugin's name and meaning. Empty when the " +
          "course's plugin has no character study. 404 when the caller is not enrolled.",
        tags: ['library'],
        params: courseIdParamsSchema,
        querystring: emptyQuerySchema,
        response: { 200: componentListSchema, ...errors },
      },
    },
    async (request) => components.listComponents(app.db, scopedUserId(request), request.params.id),
  );
  app.get(
    '/courses/:id/components/:component',
    {
      schema: {
        summary:
          "A component's family: the course's active kanji with it, with the caller's stages",
        description:
          'Archived items and kanji of other courses are left out. 404 when the caller is not ' +
          'enrolled, the plugin has no character study, or no kanji of the course has the component.',
        tags: ['library'],
        params: componentParamsSchema,
        querystring: emptyQuerySchema,
        response: { 200: componentDetailSchema, ...errors },
      },
    },
    async (request) =>
      components.getComponent(
        app.db,
        scopedUserId(request),
        request.params.id,
        request.params.component,
      ),
  );
  // FR-248, FR-050
  app.post(
    '/courses/:id/components/:component/session',
    {
      schema: {
        summary: "Start a 10-exercise session on a component's family, or resume the unexpired one",
        description:
          'Exercises on up to 5 taught kanji of the family, due ones first, with other members ' +
          'as choice distractors. Kanji the caller has not learned are not locked: each gets its ' +
          'teaching card first, and `beyond` says where the path teaches the first of them. ' +
          'Completed through POST /lesson-sessions/:id/complete with drill XP; answers on due ' +
          'items count as review answers. Kept for 24 hours. 404 as for the family; 409 when ' +
          'no lesson teaches a kanji of the family.',
        tags: ['library'],
        params: componentParamsSchema,
        querystring: emptyQuerySchema,
        body: emptyBodySchema,
        response: { 200: componentSessionSchema, ...errors, 409: apiErrorSchema },
      },
    },
    async (request) =>
      startComponentSession(
        app.db,
        scopedUserId(request),
        request.params.id,
        request.params.component,
      ),
  );
  // FR-252 (#316)
  app.get(
    '/courses/:id/character-practice',
    {
      schema: {
        summary: "The course plugin's character practice scripts, with learned counts",
        description:
          'Each script has the number of its characters the caller has learned; practice needs ' +
          'at least 3. Empty when the plugin has none. 404 when the caller is not enrolled.',
        tags: ['library'],
        params: courseIdParamsSchema,
        querystring: emptyQuerySchema,
        response: { 200: characterPracticeListSchema, ...errors },
      },
    },
    async (request) => listCharacterPractice(app.db, scopedUserId(request), request.params.id),
  );
  app.post(
    '/courses/:id/character-practice/:script/session',
    {
      schema: {
        summary:
          'Start a 10-exercise session on random learned characters of a script, or resume it',
        description:
          'Exercises on up to 5 learned characters of the script, with the learned set as ' +
          'distractors; no teaching cards. Completed through POST /lesson-sessions/:id/complete ' +
          'with drill XP; no review answers, review entries or path progress. Kept for 24 hours. ' +
          '404 for a script the plugin does not list; 409 until 3 characters are learned.',
        tags: ['library'],
        params: characterPracticeParamsSchema,
        querystring: emptyQuerySchema,
        body: emptyBodySchema,
        response: { 200: characterPracticeSessionSchema, ...errors, 409: apiErrorSchema },
      },
    },
    async (request) =>
      startCharacterPracticeSession(
        app.db,
        scopedUserId(request),
        request.params.id,
        request.params.script,
      ),
  );
};
