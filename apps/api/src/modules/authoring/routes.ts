import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  apiErrorSchema,
  authoringIdParamsSchema,
  courseLevelSchema,
  createLessonRequestSchema,
  createSectionRequestSchema,
  createUnitRequestSchema,
  emptyQuerySchema,
  sectionLevelSchema,
  unitLevelSchema,
  updateLessonRequestSchema,
  updateSectionRequestSchema,
  updateUnitRequestSchema,
} from '@manabi/core';
import * as authoring from './service';

const errors = {
  400: apiErrorSchema,
  401: apiErrorSchema,
  403: apiErrorSchema,
  404: apiErrorSchema,
  409: apiErrorSchema,
};

const tags = ['authoring'];
const querystring = emptyQuerySchema;
const params = authoringIdParamsSchema;
const courseLevel = { 200: courseLevelSchema, ...errors };
const sectionLevel = { 200: sectionLevelSchema, ...errors };
const unitLevel = { 200: unitLevelSchema, ...errors };

/**
 * FR-220, FR-225, #520: the editor of a course, one level at a time. The auth guard requires the admin role for everything
 * under /authoring (FR-006). Every change answers with the level it changed.
 */
export const authoringRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    '/authoring/courses/:id',
    {
      schema: {
        summary: "A course's sections in order, each with its number of units",
        tags,
        querystring,
        params,
        response: courseLevel,
      },
    },
    async (request) => authoring.getCourseLevel(app.db, request.params.id),
  );

  app.get(
    '/authoring/sections/:id',
    {
      schema: {
        summary: "A section's units in order, drafts included, each with its number of lessons",
        tags,
        querystring,
        params,
        response: sectionLevel,
      },
    },
    async (request) => authoring.getSectionLevel(app.db, request.params.id),
  );

  app.get(
    '/authoring/units/:id',
    {
      schema: {
        summary: "A unit's lessons in order, drafts included",
        tags,
        querystring,
        params,
        response: unitLevel,
      },
    },
    async (request) => authoring.getUnitLevel(app.db, request.params.id),
  );

  app.post(
    '/authoring/courses/:id/sections',
    {
      schema: {
        summary: "Add a section at the end of the course; its key is the course's key plus slug",
        tags,
        querystring,
        params,
        body: createSectionRequestSchema,
        response: courseLevel,
      },
    },
    async (request) => authoring.createSection(app.db, request.params.id, request.body),
  );

  app.patch(
    '/authoring/sections/:id',
    {
      schema: {
        summary: 'Rename a section, change its level or move it to another position',
        tags,
        querystring,
        params,
        body: updateSectionRequestSchema,
        response: courseLevel,
      },
    },
    async (request) => authoring.updateSection(app.db, request.params.id, request.body),
  );

  app.delete(
    '/authoring/sections/:id',
    {
      schema: {
        summary: 'Delete a section with its units and lessons; archived instead if it has progress',
        tags,
        querystring,
        params,
        response: courseLevel,
      },
    },
    async (request) => authoring.deleteSection(app.db, request.params.id),
  );

  app.post(
    '/authoring/units',
    {
      schema: {
        summary: 'Add a draft unit at the end of a section',
        tags,
        querystring,
        body: createUnitRequestSchema,
        response: sectionLevel,
      },
    },
    async (request) => authoring.createUnit(app.db, request.body),
  );

  app.patch(
    '/authoring/units/:id',
    {
      schema: {
        summary: 'Rename, publish or unpublish a unit, or move it to another position',
        tags,
        querystring,
        params,
        body: updateUnitRequestSchema,
        response: sectionLevel,
      },
    },
    async (request) => authoring.updateUnit(app.db, request.params.id, request.body),
  );

  app.delete(
    '/authoring/units/:id',
    {
      schema: {
        summary: 'Delete a unit with its lessons; archived instead if it has progress',
        tags,
        querystring,
        params,
        response: sectionLevel,
      },
    },
    async (request) => authoring.deleteUnit(app.db, request.params.id),
  );

  app.post(
    '/authoring/lessons',
    {
      schema: {
        summary: 'Add a draft lesson at the end of a unit',
        tags,
        querystring,
        body: createLessonRequestSchema,
        response: unitLevel,
      },
    },
    async (request) => authoring.createLesson(app.db, request.body),
  );

  app.patch(
    '/authoring/lessons/:id',
    {
      schema: {
        summary: 'Rename, retype, publish or unpublish a lesson, or move it to another position',
        tags,
        querystring,
        params,
        body: updateLessonRequestSchema,
        response: unitLevel,
      },
    },
    async (request) => authoring.updateLesson(app.db, request.params.id, request.body),
  );

  app.delete(
    '/authoring/lessons/:id',
    {
      schema: {
        summary: 'Delete a lesson; archived instead if it has progress',
        tags,
        querystring,
        params,
        response: unitLevel,
      },
    },
    async (request) => authoring.deleteLesson(app.db, request.params.id),
  );
};
