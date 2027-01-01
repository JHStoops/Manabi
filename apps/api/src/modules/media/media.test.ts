import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { TtsProvider, TtsRequest } from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import { wav } from '../../test/audio';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedCourse, seedUser } from '../../test/fixtures';
import { sessionOf } from '../../test/session';
import { languagePlugins } from '../../plugins';
import { AttemptLimiter } from '../../rateLimit';
import { hashPassword } from '../auth/passwords';
import { kokoroProvider } from './kokoro';
import { spokenClip } from './service';

// Issue #65: FR-131, FR-136, IF-09, NFR-07, NFR-23. Needs ffmpeg and ffprobe on the PATH.

const PASSWORD = 'correct horse battery';
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** A fake engine that records what it was sent and answers after a tick. */
function fakeTts() {
  const calls: TtsRequest[] = [];
  const provider: TtsProvider = {
    synthesize: async (req) => {
      calls.push(req);
      await new Promise((r) => setTimeout(r, 20));
      return wav();
    },
  };
  return { calls, provider };
}

describeWithDb('media audio API', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let mediaDir: string;

  beforeEach(async () => {
    mediaDir = await mkdtemp(join(tmpdir(), 'manabi-media-'));
    // #567: a new clip's voice is random; 0 picks each language's first voice.
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await current?.close();
    current = undefined;
    await rm(mediaDir, { recursive: true, force: true });
  });

  async function start(tts: TtsProvider) {
    current = await testApp({
      pool: pool(),
      env: { MEDIA_DIR: mediaDir },
      tts,
    });
    await seedUser(pool(), { username: 'amy', passwordHash: await hashPassword(PASSWORD) });
    const { cookies } = await sessionOf(current.app, 'amy', PASSWORD);
    return (url: string, headers: Record<string, string> = {}) =>
      current!.app.inject({ url, headers, cookies });
  }

  async function seedWord(written: string, reading: string): Promise<number> {
    const courseId = await seedCourse(pool());
    await query(pool(), `UPDATE courses SET status = 'published' WHERE id = $1`, [courseId]);
    const [row] = await query<{ id: number }>(
      pool(),
      `INSERT INTO items (course_id, key, type, data) VALUES ($1, 'ja:word:mizu', 'word', $2)
       RETURNING id`,
      [courseId, JSON.stringify({ written, reading })],
    );
    return row!.id;
  }

  const assets = () =>
    query<{ origin: string; path: string; text_hash: string }>(
      pool(),
      `SELECT origin, path, text_hash FROM audio_assets ORDER BY id`,
    );

  it('generates and stores a clip on first play, then serves the cached file (FR-131)', async () => {
    const tts = fakeTts();
    const get = await start(tts.provider);
    const id = await seedWord('水', 'みず');

    const first = await get(`/api/v1/media/audio/item/${id}`);
    expect(first.statusCode).toBe(200);
    expect(first.headers['content-type']).toBe('audio/ogg');
    expect(first.rawPayload.subarray(0, 4).toString()).toBe('OggS');
    expect(await assets()).toEqual([
      { origin: 'generated', path: `audio/item/${id}-jf_alpha.opus`, text_hash: sha256('みず') },
    ]);
    expect(await readFile(join(mediaDir, `audio/item/${id}-jf_alpha.opus`))).toEqual(
      first.rawPayload,
    );

    const second = await get(`/api/v1/media/audio/item/${id}`);
    expect(second.statusCode).toBe(200);
    expect(second.rawPayload).toEqual(first.rawPayload);
    expect(tts.calls).toHaveLength(1);
  });

  it('sends the engine the kana reading, never the written form (FR-136)', async () => {
    const tts = fakeTts();
    const get = await start(tts.provider);
    const itemId = await seedWord('水', 'みず');
    const [sentence] = await query<{ id: number }>(
      pool(),
      `INSERT INTO sentences (course_id, text, tokens, translation)
       SELECT course_id, '水を飲みます', $1, 'I drink water.' FROM items WHERE id = $2
       RETURNING id`,
      [
        JSON.stringify([
          { surface: '水', base: '水', reading: 'みず' },
          { surface: 'を', base: 'を', reading: 'を' },
          { surface: '飲みます', base: '飲む', reading: 'のみます' },
        ]),
        itemId,
      ],
    );

    expect((await get(`/api/v1/media/audio/item/${itemId}`)).statusCode).toBe(200);
    expect((await get(`/api/v1/media/audio/sentence/${sentence!.id}`)).statusCode).toBe(200);
    expect(tts.calls).toEqual([
      { text: '水', reading: 'みず', provider: 'kokoro', voice: 'jf_alpha', language: 'j' },
      {
        text: '水を飲みます',
        reading: 'みずをのみます',
        provider: 'kokoro',
        voice: 'jf_alpha',
        language: 'j',
      },
    ]);
  });

  it('sends the engine Spanish as Latin America says it, and shows the clip as the word (#527)', async () => {
    const tts = fakeTts();
    const get = await start(tts.provider);
    const id = await seedWord('zapato', 'zapato');
    await query(pool(), `UPDATE courses SET plugin = 'es', target_lang = 'es'`);
    expect((await get(`/api/v1/media/audio/item/${id}`)).statusCode).toBe(200);
    expect(tts.calls).toEqual([
      { text: 'zapato', reading: 'sapato', provider: 'kokoro', voice: 'ef_dora', language: 'e' },
    ]);
  });

  it('sends Silero Russian with its stress mark, in a random voice (#567)', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.99);
    const tts = fakeTts();
    const get = await start(tts.provider);
    const id = await seedWord('дом', 'дом');
    await query(pool(), `UPDATE courses SET plugin = 'ru', target_lang = 'ru'`);
    const data = { written: 'замок', stressed: 'замо\u0301к', senses: [{ meanings: ['lock'] }] };
    await query(pool(), `UPDATE items SET data = $1`, [JSON.stringify(data)]);
    expect((await get(`/api/v1/media/audio/item/${id}`)).statusCode).toBe(200);
    expect(tts.calls).toEqual([
      { text: 'замок', reading: 'замо\u0301к', provider: 'silero', voice: 'xenia' },
    ]);
  });

  it('leaves a language without voices to the device (NFR-23)', async () => {
    const ru = languagePlugins.get('ru');
    jest.replaceProperty(ru, 'ttsVoice', { ...ru.ttsVoice, voices: [] });
    const tts = fakeTts();
    const get = await start(tts.provider);
    const id = await seedWord('дом', 'дом');
    await query(pool(), `UPDATE courses SET plugin = 'ru', target_lang = 'ru'`);
    const data = { written: 'дом', senses: [{ meanings: ['house'] }] };
    await query(pool(), `UPDATE items SET data = $1`, [JSON.stringify(data)]);
    expect((await get(`/api/v1/media/audio/item/${id}`)).statusCode).toBe(503);
    await expect(
      spokenClip(
        {
          tts: tts.provider,
          mediaDir,
          log: current!.app.log,
          limiter: current!.app.ttsLimiter,
          userId: 1,
        },
        ru,
        {
          text: '1',
          reading: 'оди\u0301н',
        },
      ),
    ).rejects.toMatchObject({ code: 'service_unavailable' });
    expect(tts.calls).toEqual([]);
  });

  it('limits new spoken clips per account, never stored ones (FR-272)', async () => {
    const tts = fakeTts();
    await start(tts.provider);
    const ja = languagePlugins.get('ja');
    const req = {
      tts: tts.provider,
      mediaDir,
      log: current!.app.log,
      limiter: new AttemptLimiter({ limit: 1, windowMs: 60_000 }),
      userId: 1,
    };
    const first = await spokenClip(req, ja, { text: '一', reading: 'いち' });
    await expect(spokenClip(req, ja, { text: '二', reading: 'に' })).rejects.toMatchObject({
      code: 'rate_limited',
    });
    expect(tts.calls).toHaveLength(1);
    // The limiter is spent, yet the stored clip is still served.
    await expect(spokenClip(req, ja, { text: '一', reading: 'いち' })).resolves.toEqual(first);
    expect(tts.calls).toHaveLength(1);
  });

  it('sends each provider to its own engine (#567)', async () => {
    current = await testApp({
      pool: pool(),
      env: { TTS_URL: 'http://tts:8880', SILERO_URL: 'http://silero:8881' },
    });
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockImplementation(() => Promise.resolve(new Response(new Uint8Array([1]))));
    for (const provider of ['kokoro', 'silero'] as const) {
      await current.app.tts.synthesize({ text: 'a', reading: 'a', provider, voice: 'v' });
    }
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      'http://tts:8880/v1/audio/speech',
      'http://silero:8881/v1/audio/speech',
    ]);
  });

  it("keeps a stored clip in any of the language's voices (#567)", async () => {
    const tts = fakeTts();
    const get = await start(tts.provider);
    const id = await seedWord('水', 'みず');
    await mkdir(join(mediaDir, 'audio/item'), { recursive: true });
    await writeFile(join(mediaDir, `audio/item/${id}-jf_tebukuro.opus`), 'tebukuro');
    await query(
      pool(),
      `INSERT INTO audio_assets (owner_type, owner_id, voice, path, origin, text_hash)
       VALUES ('item', $1, 'jf_tebukuro', $2, 'generated', $3)`,
      [id, `audio/item/${id}-jf_tebukuro.opus`, sha256('みず')],
    );
    expect((await get(`/api/v1/media/audio/item/${id}`)).payload).toBe('tebukuro');
    expect(tts.calls).toEqual([]);
  });

  it('generates a kana clip from its character (#315, FR-130)', async () => {
    const tts = fakeTts();
    const get = await start(tts.provider);
    const courseId = await seedCourse(pool());
    await query(pool(), `UPDATE courses SET status = 'published' WHERE id = $1`, [courseId]);
    const [kana] = await query<{ id: number }>(
      pool(),
      `INSERT INTO items (course_id, key, type, data) VALUES ($1, 'ja:kana:sa', 'kana', $2)
       RETURNING id`,
      [courseId, JSON.stringify({ character: 'さ', script: 'hiragana', romaji: 'sa' })],
    );

    expect((await get(`/api/v1/media/audio/item/${kana!.id}`)).statusCode).toBe(200);
    expect(tts.calls).toEqual([
      { text: 'ja:kana:sa', reading: 'さ', provider: 'kokoro', voice: 'jf_alpha', language: 'j' },
    ]);
  });

  it('regenerates when the reading changes', async () => {
    const tts = fakeTts();
    const get = await start(tts.provider);
    const id = await seedWord('上手', 'うわて');
    await get(`/api/v1/media/audio/item/${id}`);
    await query(pool(), `UPDATE items SET overrides = '{"reading": "じょうず"}' WHERE id = $1`, [
      id,
    ]);

    expect((await get(`/api/v1/media/audio/item/${id}`)).statusCode).toBe(200);
    expect(tts.calls.map((c) => c.reading)).toEqual(['うわて', 'じょうず']);
    expect((await assets()).map((a) => a.text_hash)).toEqual([sha256('じょうず')]);
  });

  it('serves a current uploaded clip and never overwrites an uploaded one', async () => {
    const tts = fakeTts();
    const get = await start(tts.provider);
    const id = await seedWord('水', 'みず');
    await mkdir(join(mediaDir, 'uploads'));
    await writeFile(join(mediaDir, 'uploads/mizu.opus'), 'recorded');
    const upload = (hash: string) =>
      query(
        pool(),
        `INSERT INTO audio_assets (owner_type, owner_id, path, origin, text_hash)
         VALUES ('item', $1, 'uploads/mizu.opus', 'uploaded', $2)
         ON CONFLICT (owner_type, owner_id, voice, origin) DO UPDATE SET text_hash = $2`,
        [id, hash],
      );

    await upload(sha256('みず'));
    expect((await get(`/api/v1/media/audio/item/${id}`)).payload).toBe('recorded');
    expect(tts.calls).toHaveLength(0);

    // A stale upload: a generated clip is added beside it.
    await upload(sha256('old'));
    expect((await get(`/api/v1/media/audio/item/${id}`)).payload).not.toBe('recorded');
    expect(tts.calls).toHaveLength(1);
    expect((await assets()).map((a) => [a.origin, a.path])).toEqual([
      ['uploaded', 'uploads/mizu.opus'],
      ['generated', `audio/item/${id}-jf_alpha.opus`],
    ]);
    expect(await readFile(join(mediaDir, 'uploads/mizu.opus'), 'utf8')).toBe('recorded');
  });

  it('sends an ETag and answers 304 for an unchanged clip (#66)', async () => {
    const tts = fakeTts();
    const get = await start(tts.provider);
    const id = await seedWord('上手', 'うわて');
    const first = await get(`/api/v1/media/audio/item/${id}`);
    expect(first.headers['cache-control']).toBe('private, no-cache');
    const etag = first.headers.etag as string;
    expect(etag).toMatch(/^"[0-9a-f]{32}"$/);

    const again = await get(`/api/v1/media/audio/item/${id}`, { 'if-none-match': etag });
    expect(again.statusCode).toBe(304);
    expect(again.rawPayload).toHaveLength(0);
    expect(again.headers.etag).toBe(etag);
    expect(
      (await get(`/api/v1/media/audio/item/${id}`, { 'if-none-match': `"x", W/${etag}` }))
        .statusCode,
    ).toBe(304);

    // A new reading is a new clip: the old tag no longer matches.
    await query(pool(), `UPDATE items SET overrides = '{"reading": "じょうず"}' WHERE id = $1`, [
      id,
    ]);
    const changed = await get(`/api/v1/media/audio/item/${id}`, { 'if-none-match': etag });
    expect(changed.statusCode).toBe(200);
    expect(changed.headers.etag).not.toBe(etag);
    expect(tts.calls).toHaveLength(2);
  });

  it('generates once for two concurrent first requests', async () => {
    const tts = fakeTts();
    const get = await start(tts.provider);
    const id = await seedWord('水', 'みず');
    const [a, b] = await Promise.all([
      get(`/api/v1/media/audio/item/${id}`),
      get(`/api/v1/media/audio/item/${id}`),
    ]);
    expect([a.statusCode, b.statusCode]).toEqual([200, 200]);
    expect(a.rawPayload).toEqual(b.rawPayload);
    expect(tts.calls).toHaveLength(1);
  });

  it('hides clips of draft courses and archived items from learners, not admins (#384)', async () => {
    const tts = fakeTts();
    const get = await start(tts.provider);
    const id = await seedWord('水', 'みず');
    const url = `/api/v1/media/audio/item/${id}`;
    await query(pool(), `UPDATE courses SET status = 'draft'`);
    expect((await get(url)).statusCode).toBe(404);
    await query(pool(), `UPDATE courses SET status = 'published'`);
    await query(pool(), `UPDATE items SET archived_at = now()`);
    expect((await get(url)).statusCode).toBe(404);
    expect(tts.calls).toHaveLength(0);

    await query(pool(), `UPDATE users SET role = 'admin'`);
    await query(pool(), `UPDATE courses SET status = 'draft'`);
    expect((await get(url)).statusCode).toBe(200);
  });

  it('speaks the reading of a dictionary entry no course word stands for (FR-263, FR-130)', async () => {
    const tts = fakeTts();
    const get = await start(tts.provider);
    await seedWord('水', 'みず');
    const [entry] = await query<{ id: number }>(
      pool(),
      `INSERT INTO dictionary_entries (course_id, source_id, written, reading, data, common, crude,
                                       characters, meanings, meaning_words)
       SELECT course_id, 'x1', '紅葉鳥', 'もみじどり', '{}', false, false, '{}', '{}', ''
         FROM items LIMIT 1 RETURNING id`,
    );
    const url = `/api/v1/media/audio/entry/${entry!.id}`;
    const res = await get(url);
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('audio/ogg');
    expect(tts.calls).toEqual([
      {
        text: '紅葉鳥',
        reading: 'もみじどり',
        provider: 'kokoro',
        voice: 'jf_alpha',
        language: 'j',
      },
    ]);
    expect(await assets()).toEqual([
      {
        origin: 'generated',
        path: `audio/entry/${entry!.id}-jf_alpha.opus`,
        text_hash: sha256('もみじどり'),
      },
    ]);

    // A draft course hides it from learners, not from admins; an unknown id is 404.
    await query(pool(), `UPDATE courses SET status = 'draft'`);
    expect((await get(url)).statusCode).toBe(404);
    await query(pool(), `UPDATE users SET role = 'admin'`);
    expect((await get(url)).statusCode).toBe(200);
    expect((await get('/api/v1/media/audio/entry/999')).statusCode).toBe(404);
  });

  it('answers 404 for an unknown item', async () => {
    const get = await start(fakeTts().provider);
    expect((await get('/api/v1/media/audio/item/999')).json()).toMatchObject({
      error: { code: 'not_found' },
    });
  });

  it('limits new clips per account, never stored ones (FR-272)', async () => {
    const tts = fakeTts();
    const amy = await start(tts.provider);
    // A small limiter stands in for the production 60 a minute.
    current!.app.ttsLimiter = new AttemptLimiter({ limit: 2, windowMs: 60_000 });
    await seedUser(pool(), { username: 'bob', passwordHash: await hashPassword(PASSWORD) });
    const bobSession = await sessionOf(current!.app, 'bob', PASSWORD);
    const bob = (url: string) => current!.app.inject({ url, cookies: bobSession.cookies });
    const a = await seedWord('水', 'みず');
    const [b, c] = (
      await query<{ id: number }>(
        pool(),
        `INSERT INTO items (course_id, key, type, data)
         SELECT course_id, k, 'word', d::jsonb FROM items,
           (VALUES ('ja:word:hi', '{"written":"火","reading":"ひ"}'),
                   ('ja:word:ki', '{"written":"木","reading":"き"}')) AS v(k, d)
         WHERE id = $1 RETURNING id`,
        [a],
      )
    ).map((r) => r.id);

    expect((await amy(`/api/v1/media/audio/item/${a}`)).statusCode).toBe(200);
    expect((await amy(`/api/v1/media/audio/item/${b}`)).statusCode).toBe(200);

    const refused = await amy(`/api/v1/media/audio/item/${c}`);
    expect(refused.statusCode).toBe(429);
    expect(refused.json()).toMatchObject({
      error: { code: 'rate_limited', details: { retryAfterSeconds: expect.any(Number) } },
    });
    expect(tts.calls).toHaveLength(2);

    // Stored clips still play, and do not count.
    expect((await amy(`/api/v1/media/audio/item/${a}`)).statusCode).toBe(200);
    expect(tts.calls).toHaveLength(2);

    // Another account has its own count.
    expect((await bob(`/api/v1/media/audio/item/${c}`)).statusCode).toBe(200);
    expect(tts.calls).toHaveLength(3);
  });

  it('answers service_unavailable with the engine stopped, and study still works (NFR-23)', async () => {
    // Nothing listens on port 1.
    const get = await start(kokoroProvider('http://127.0.0.1:1'));
    const id = await seedWord('水', 'みず');
    const response = await get(`/api/v1/media/audio/item/${id}`);
    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({ error: { code: 'service_unavailable' } });
    expect(await assets()).toEqual([]);
    expect((await get('/api/v1/courses')).statusCode).toBe(200);
  });

  it('stores mono Opus at or under 32 kbps with silence trimmed (NFR-07)', async () => {
    const get = await start(fakeTts().provider);
    const id = await seedWord('水', 'みず');
    expect((await get(`/api/v1/media/audio/item/${id}`)).statusCode).toBe(200);
    const { stdout } = await promisify(execFile)('ffprobe', [
      ...['-v', 'error', '-of', 'json'],
      ...['-show_entries', 'stream=codec_name,channels:format=duration,bit_rate'],
      join(mediaDir, `audio/item/${id}-jf_alpha.opus`),
    ]);
    const probe = JSON.parse(stdout) as {
      streams: { codec_name: string; channels: number }[];
      format: { duration: string; bit_rate: string };
    };
    expect(probe.streams).toEqual([{ codec_name: 'opus', channels: 1 }]);
    expect(Number(probe.format.bit_rate)).toBeLessThanOrEqual(32_000);
    // 2.5 s in, 1.5 s of tone: the 0.5 s pads are cut down to 50 ms each.
    expect(Number(probe.format.duration)).toBeLessThan(1.8);
  });
});

describe('kokoroProvider (IF-09)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('posts only the reading to Kokoro with the voice and lang_code (FR-136)', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response(new Uint8Array([1, 2, 3])));
    const bytes = await kokoroProvider('http://tts:8880').synthesize({
      text: '水',
      reading: 'みず',
      provider: 'kokoro',
      voice: 'jf_alpha',
      language: 'j',
    });
    expect(bytes).toEqual(new Uint8Array([1, 2, 3]));
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe('http://tts:8880/v1/audio/speech');
    expect(JSON.parse(init!.body as string)).toEqual({
      model: 'kokoro',
      input: 'みず',
      voice: 'jf_alpha',
      lang_code: 'j',
      response_format: 'wav',
      speed: 1,
    });
    expect(init!.body).not.toContain('水');
  });

  it('throws when Kokoro fails', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response('boom', { status: 500 }));
    await expect(
      kokoroProvider('http://tts:8880').synthesize({
        text: '',
        reading: 'a',
        provider: 'kokoro',
        voice: 'v',
      }),
    ).rejects.toThrow('Kokoro answered 500');
  });
});
