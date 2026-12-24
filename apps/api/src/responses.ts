import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';
import type { FastifyInstance } from 'fastify';

// NFR-01, NFR-04: what goes over the network. Nginx Proxy Manager compresses only text/html by
// default, so the API compresses its own JSON (static files are compressed at build time), and a
// GET whose answer has not changed is answered with an empty 304.

const brotli = promisify(brotliCompress);
const gzipped = promisify(gzip);

/** Below this a response fits in one packet either way. */
const MIN_COMPRESSED_BYTES = 1024;

/**
 * Brotli's default level (11) takes most of a second on a course path; 5 takes a few
 * milliseconds for a result about a quarter larger.
 */
const BROTLI_LEVEL = 5;

/** The best encoding the client accepts, or null. An encoding with `q=0` is refused. */
export function acceptedEncoding(header: string | undefined): 'br' | 'gzip' | null {
  const accepted = new Set(
    (header ?? '')
      .toLowerCase()
      .split(',')
      .map((part) => part.trim().split(/\s*;\s*/))
      .filter(([, q]) => !/^q=0(\.0*)?$/.test(q ?? ''))
      .map(([name]) => name),
  );
  return accepted.has('br') ? 'br' : accepted.has('gzip') ? 'gzip' : null;
}

/** Whether an If-None-Match header names `etag` (weak comparison, as the header asks for). */
export function etagMatches(header: string | undefined, etag: string): boolean {
  const opaque = (tag: string) => tag.trim().replace(/^W\//, '');
  return (header ?? '')
    .split(',')
    .some((tag) => opaque(tag) === '*' || opaque(tag) === opaque(etag));
}

/**
 * Compresses JSON responses and answers unchanged GETs with 304. Audio and other files are left
 * alone: they are streams or buffers, not serialized JSON. A browser may keep a JSON response but
 * must ask before each use (`no-cache`), and signed-out requests are refused before this runs, so
 * progress always comes from the server.
 */
export function sendLess(app: FastifyInstance): void {
  app.addHook('onSend', async (request, reply, payload) => {
    if (typeof payload !== 'string') return payload;
    if (!String(reply.getHeader('content-type')).startsWith('application/json')) return payload;

    if (request.method === 'GET' && reply.statusCode === 200) {
      const etag = `W/"${createHash('sha1').update(payload).digest('base64url')}"`;
      reply.header('etag', etag);
      if (!reply.hasHeader('cache-control')) reply.header('cache-control', 'private, no-cache');
      if (etagMatches(request.headers['if-none-match'], etag)) {
        reply.code(304).removeHeader('content-type');
        return null;
      }
    }

    if (Buffer.byteLength(payload) < MIN_COMPRESSED_BYTES) return payload;
    reply.header('vary', 'accept-encoding');
    const encoding = acceptedEncoding(request.headers['accept-encoding']);
    if (!encoding) return payload;
    reply.header('content-encoding', encoding).removeHeader('content-length');
    return encoding === 'br'
      ? brotli(payload, {
          params: {
            [constants.BROTLI_PARAM_QUALITY]: BROTLI_LEVEL,
            [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT,
          },
        })
      : gzipped(payload);
  });
}
