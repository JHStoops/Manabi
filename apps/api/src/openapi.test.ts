import { AUDIO_UPLOAD_TYPES } from '@manabi/core';
import { buildOpenApiDocument } from './openapi';

type Operation = {
  parameters?: { in: string; name: string; schema: Record<string, unknown> }[];
  responses: Record<string, unknown>;
  requestBody?: { content: Record<string, { schema: unknown }> };
};

// IF-05
describe('buildOpenApiDocument', () => {
  let document: Record<string, unknown>;
  beforeAll(async () => {
    document = await buildOpenApiDocument();
  });

  function operation(path: string, method: string): Operation {
    const paths = document.paths as Record<string, Record<string, Operation>>;
    const op = paths[path]?.[method];
    if (!op) throw new Error(`No ${method} ${path} in the document`);
    return op;
  }

  it('describes the API routes without a database', () => {
    expect(document.openapi).toBe('3.0.3');
    expect(Object.keys(document.paths as object)).toEqual(
      expect.arrayContaining(['/api/v1/healthz', '/api/v1/auth/login', '/api/v1/me']),
    );
  });

  it('is the same on every build', async () => {
    expect(JSON.stringify(await buildOpenApiDocument())).toBe(JSON.stringify(document));
  });

  it('documents a piped path parameter by what the client sends', () => {
    const id = operation('/api/v1/me/sessions/{id}', 'delete').parameters?.find(
      (p) => p.in === 'path' && p.name === 'id',
    );
    expect(id?.schema).toEqual({ type: 'string', pattern: '^[1-9][0-9]{0,15}$' });
  });

  it('keeps the error shape on error responses', () => {
    expect(operation('/api/v1/me', 'get').responses).toHaveProperty('401');
  });

  // FR-132
  it('describes the raw audio upload body and its 415', () => {
    const put = operation('/api/v1/authoring/audio/{ownerType}/{ownerId}', 'put');
    expect(Object.keys(put.requestBody?.content ?? {})).toEqual([...AUDIO_UPLOAD_TYPES]);
    expect(put.requestBody?.content['audio/webm']?.schema).toEqual({
      type: 'string',
      format: 'binary',
    });
    expect(put.responses).toHaveProperty('415');
  });

  // NFR-13: the API is one process, so no learner request may carry text or lists without a limit.
  it('limits every text and list a learner sends', () => {
    type Schema = { [key: string]: unknown };
    const open: string[] = [];
    const walk = (schema: Schema, at: string): void => {
      const { type, pattern } = schema as { type?: string; pattern?: string };
      const anyLength = !pattern || /[*+]\$?$/.test(pattern);
      if (type === 'string' && !schema.maxLength && !schema.enum && anyLength) open.push(at);
      if (type === 'array') {
        if (!schema.maxItems) open.push(`${at}[]`);
        walk((schema.items ?? {}) as Schema, `${at}[]`);
      }
      for (const key of ['anyOf', 'oneOf', 'allOf']) {
        ((schema[key] ?? []) as Schema[]).forEach((part) => walk(part, at));
      }
      for (const [name, part] of Object.entries((schema.properties ?? {}) as Schema)) {
        walk(part as Schema, `${at}.${name}`);
      }
    };
    for (const [path, methods] of Object.entries(document.paths as Record<string, object>)) {
      if (/^\/api\/v1\/(admin|authoring)\//.test(path)) continue;
      for (const [method, op] of Object.entries(methods as Record<string, Operation>)) {
        for (const p of op.parameters ?? []) walk(p.schema, `${method} ${path} ?${p.name}`);
        for (const { schema } of Object.values(op.requestBody?.content ?? {})) {
          walk(schema as Schema, `${method} ${path}`);
        }
      }
    }
    // Checked to be one character. Answers (`attempts`) are any value here and are limited by
    // their exercise type's own schema.
    expect(open).toEqual(['patch /api/v1/me.settings.avatarInitial']);
  });
});
