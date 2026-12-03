import type { FastifyInstance } from 'fastify';
import type { DefineResult, Tile } from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';

// API tests for tap-to-define (issue #76): FR-093, DR-12.

const PASSWORD = 'correct horse battery';
const word = (written: string, reading: string, meaning: string) =>
  JSON.stringify({ written, reading, senses: [{ partsOfSpeech: [], meanings: [meaning] }] });
const tile = (surface: string, reading: string, base = surface, itemId?: number): Tile => ({
  surface,
  base,
  reading,
  ...(itemId ? { itemId } : {}),
});

describeWithDb('define API', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let app: FastifyInstance;

  beforeEach(async () => {
    current = await testApp({ pool: pool() });
    app = current.app;
  });

  afterEach(async () => {
    await current?.close();
    current = undefined;
  });

  function sql<R extends object = { id: number }>(text: string, params: unknown[] = []) {
    return query<R>(pool(), text, params);
  }

  /** A published ja course with words (one archived), and a draft course with one word. */
  async function seed() {
    const courses = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('ja-en', 'ja', 'en', 'ja', 'Japanese', 'published'),
              ('ja-draft', 'ja', 'en', 'ja', 'Draft', 'draft') RETURNING id`,
    );
    const rows = await sql<{ id: number; key: string }>(
      `INSERT INTO items (course_id, key, type, data, archived_at)
       SELECT t.course, t.key, 'word', t.data::jsonb, CASE WHEN t.archived THEN now() END
         FROM unnest($1::bigint[], $2::text[], $3::text[], $4::boolean[])
              AS t (course, key, data, archived)
       RETURNING id, key`,
      [
        [1, 1, 1, 1, 1, 2].map((n) => courses[n - 1]!.id),
        [
          'ja:word:お願い:おねがい',
          'ja:word:お願いします:おねがいします',
          'ja:word:食べる:たべる',
          'ja:word:水:みず',
          'ja:word:火:ひ',
          'ja:word:木:き',
        ],
        [
          word('お願い', 'おねがい', 'request'),
          word('お願いします', 'おねがいします', 'please'),
          word('食べる', 'たべる', 'to eat'),
          word('水', 'みず', 'water'),
          word('火', 'ひ', 'fire'),
          word('木', 'き', 'tree'),
        ],
        [false, false, false, false, true, false],
      ],
    );
    return Object.fromEntries(rows.map((r) => [r.key, r.id]));
  }

  async function signIn(role: 'learner' | 'admin' = 'learner') {
    await seedUser(pool(), { username: 'aiko', role, passwordHash: await hashPassword(PASSWORD) });
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: 'aiko', password: PASSWORD },
    });
    return {
      cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
      headers: { origin: 'http://localhost:3000' },
    };
  }

  const define = (session: object, tiles: Tile[], plugin = 'ja') =>
    app.inject({ method: 'POST', url: '/api/v1/define', ...session, payload: { plugin, tiles } });
  const keys = (result: DefineResult) => result.tiles.map((item) => item?.key ?? null);

  it('finds each word and the longest phrase, so a phrase beats its words', async () => {
    const id = await seed();
    const session = await signIn();
    const response = await define(session, [
      tile('水', 'みず', '水', id['ja:word:水:みず']),
      tile('お願い', 'おねがい'),
      tile('し', 'し', 'する'),
      tile('ます', 'ます'),
      tile('食べ', 'たべ', '食べる'),
    ]);
    expect(response.statusCode).toBe(200);
    const result = response.json<DefineResult>();
    expect(keys(result)).toEqual([
      'ja:word:水:みず',
      'ja:word:お願い:おねがい',
      null,
      null,
      'ja:word:食べる:たべる',
    ]);
    expect(result.phrases).toEqual([
      {
        start: 1,
        end: 4,
        item: expect.objectContaining({ key: 'ja:word:お願いします:おねがいします' }),
      },
    ]);
  });

  it('leaves out archived items, draft courses for learners, and other languages', async () => {
    const id = await seed();
    const learner = await signIn();
    const tiles = [
      tile('火', 'ひ'),
      tile('木', 'き'),
      tile('水', 'みず', '水', id['ja:word:木:き']),
    ];
    expect(keys((await define(learner, tiles)).json())).toEqual([null, null, null]);
    expect((await define(learner, tiles, 'xx')).statusCode).toBe(404);
  });

  it('prefers the exact key to another reading of the same written form', async () => {
    await seed();
    const [course] = await sql(`SELECT id FROM courses WHERE key = 'ja-en'`);
    // ひる (lower id) also starts with ja:word:日:ひ.
    await sql(
      `INSERT INTO items (course_id, key, type, data) VALUES
         ($1, 'ja:word:日:ひる', 'word', $2), ($1, 'ja:word:日:ひ', 'word', $3)`,
      [course!.id, word('日', 'ひる', 'noon'), word('日', 'ひ', 'day')],
    );
    const session = await signIn();
    expect(keys((await define(session, [tile('日', 'ひ')])).json())).toEqual(['ja:word:日:ひ']);
    expect((await define({}, [tile('日', 'ひ')])).statusCode).toBe(401);
  });

  it('shows admins the words of draft courses', async () => {
    await seed();
    const admin = await signIn('admin');
    expect(keys((await define(admin, [tile('木', 'き')])).json())).toEqual(['ja:word:木:き']);
  });
});
