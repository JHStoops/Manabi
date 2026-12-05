import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { apiErrorSchema, datasetListSchema, emptyQuerySchema } from '@manabi/core';
import { listDatasets } from './service';

/** FR-230: the imported datasets and their licences, for the About page. */
export const importsRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    '/datasets',
    {
      schema: {
        summary: 'Imported datasets with their version, licence and attribution',
        tags: ['imports'],
        querystring: emptyQuerySchema,
        response: { 200: datasetListSchema, 401: apiErrorSchema },
      },
    },
    async () => ({ datasets: await listDatasets(app.db) }),
  );
};
