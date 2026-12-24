import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { API_PREFIX } from './routeSchemas';
import { acceptedEncoding, etagMatches } from './responses';
import { testApp } from './test/app';
import type { TestApp } from './test/app';

// NFR-01, NFR-04: compressed JSON and 304 for unchanged answers.

describe('acceptedEncoding', () => {
  it.each([
    ['gzip, deflate, br', 'br'],
    ['gzip, deflate', 'gzip'],
    ['br;q=0, gzip;q=0.5', 'gzip'],
    ['BR', 'br'],
    ['gzip;q=0.0', null],
    ['identity', null],
    [undefined, null],
  ])('%s gives %s', (header, encoding) => expect(acceptedEncoding(header)).toBe(encoding));
});

it('compares If-None-Match weakly, in a list or as *', () => {
  expect(etagMatches('"a", W/"b"', '"b"')).toBe(true);
  expect(etagMatches('"b"', 'W/"b"')).toBe(true);
  expect(etagMatches('*', '"b"')).toBe(true);
  expect(etagMatches('"a"', '"b"')).toBe(false);
  expect(etagMatches(undefined, '"b"')).toBe(false);
});

describe('sendLess', () => {
  let current: TestApp;
  const big = { text: 'みず water '.repeat(500) };
  let value: object = big;

  beforeEach(async () => {
    value = big;
    current = await testApp();
    const config = { public: true };
    current.app.get('/big', { config }, async () => value);
    current.app.post('/big', { config }, async () => value);
    current.app.get('/small', { config }, async () => ({ ok: true }));
    current.app.get('/audio', { config }, (_request, reply) =>
      reply.type('audio/ogg').send(Buffer.alloc(5000)),
    );
  });
  afterEach(() => current.close());

  const get = (url: string, headers: Record<string, string> = {}) =>
    current.app.inject({ url, headers });

  it('compresses large JSON with the best encoding the client accepts', async () => {
    const br = await get('/big', { 'accept-encoding': 'gzip, br' });
    expect(br.headers).toMatchObject({ 'content-encoding': 'br', vary: 'accept-encoding' });
    expect(JSON.parse(brotliDecompressSync(br.rawPayload).toString())).toEqual(big);
    expect(Number(br.headers['content-length'])).toBe(br.rawPayload.length);
    expect(br.rawPayload.length).toBeLessThan(500);

    const gzip = await get('/big', { 'accept-encoding': 'gzip' });
    expect(gzip.headers['content-encoding']).toBe('gzip');
    expect(JSON.parse(gunzipSync(gzip.rawPayload).toString())).toEqual(big);

    const plain = await get('/big');
    expect(plain.headers['content-encoding']).toBeUndefined();
    expect(plain.json()).toEqual(big);
  });

  it('leaves small JSON and other content alone', async () => {
    for (const url of ['/small', '/audio']) {
      const response = await get(url, { 'accept-encoding': 'br' });
      expect(response.headers['content-encoding']).toBeUndefined();
    }
    expect((await get('/audio')).headers.etag).toBeUndefined();
  });

  it('answers an unchanged GET with an empty 304, and a changed one in full', async () => {
    const first = await get('/big', { 'accept-encoding': 'br' });
    expect(first.headers['cache-control']).toBe('private, no-cache');
    const headers = { 'if-none-match': String(first.headers.etag), 'accept-encoding': 'gzip' };

    const again = await get('/big', headers);
    expect(again.statusCode).toBe(304);
    expect(again.body).toBe('');
    expect(again.headers.etag).toBe(first.headers.etag);
    expect(again.headers['content-encoding']).toBeUndefined();

    value = { ...big, more: 1 };
    expect((await get('/big', headers)).statusCode).toBe(200);
  });

  it('never answers a write or an error with 304', async () => {
    const post = await current.app.inject({
      method: 'POST',
      url: '/big',
      headers: { 'if-none-match': '*' },
    });
    expect(post.statusCode).toBe(200);
    expect(post.headers.etag).toBeUndefined();
    const refused = await get(`${API_PREFIX}/me`, { 'if-none-match': '*' });
    expect(refused.statusCode).toBe(401);
  });
});
