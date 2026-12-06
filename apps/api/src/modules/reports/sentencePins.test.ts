import type { FastifyInstance } from 'fastify';
import type {
  AnswerReportPage,
  ReviewSession,
  SessionExercise,
  UnitChallengeSession,
} from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';

// API tests for sentence pins (#286): FR-229, FR-112, SDD section 6, with the real Japanese
// plugin. Generated fill the blanks come from unit challenges (FR-057); a report on one is
// accepted for that sentence only, and the pin stands in for its question in every challenge
// and review, also after the sentence's text is edited.

const PASSWORD = 'correct horse battery';
const WORDS: [string, string, string][] = [
  ['犬', 'いぬ', 'dog'],
  ['猫', 'ねこ', 'cat'],
  ['水', 'みず', 'water'],
  ['山', 'やま', 'mountain'],
  ['川', 'かわ', 'river'],
  ['魚', 'さかな', 'fish'],
];

describeWithDb('sentence pins (#286)', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let app: FastifyInstance;
  let unitId: number;
  let itemIds: number[];
  let sentenceIds: number[];

  type Who = { cookies: Record<string, string>; headers: Record<string, string> };

  async function sql<R extends object = { id: number }>(text: string, params: unknown[] = []) {
    return query<R>(pool(), text, params);
  }

  async function signIn(username: string, role: 'admin' | 'learner' = 'learner') {
    const user = await seedUser(pool(), {
      username,
      role,
      passwordHash: await hashPassword(PASSWORD),
    });
    await sql(`INSERT INTO enrollments (user_id, course_id) SELECT $1, id FROM courses`, [user.id]);
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: username, password: PASSWORD },
    });
    const cookie = response.cookies.find((c) => c.name === SESSION_COOKIE)!.value;
    const who: Who = {
      cookies: { [SESSION_COOKIE]: cookie },
      headers: { origin: 'http://localhost:3000' },
    };
    return { userId: user.id, who };
  }

  function call(who: Who, method: 'GET' | 'POST', url: string, payload?: object) {
    return app.inject({ method, url: `/api/v1${url}`, payload, ...who });
  }

  /** `word`を見る。 as tiles, the word linked to its item. */
  const tilesOf = (text: string, itemId: number) =>
    text
      .replace(/。$/u, '')
      .split('|')
      .map((surface, i) => ({
        surface,
        base: surface,
        reading: surface,
        ...(i === 0 ? { itemId } : {}),
      }));

  beforeEach(async () => {
    current = await testApp({ pool: pool() });
    app = current.app;
    const [course] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('ja-en', 'ja', 'en', 'ja', 'Japanese', 'published') RETURNING id`,
    );
    const [unit] = await sql(
      `WITH s AS (
         INSERT INTO sections (course_id, key, position, title, level_code)
         VALUES ($1, 'ja-en:n5', 0, 'N5', 'N5') RETURNING id
       )
       INSERT INTO units (section_id, key, position, title, status)
       SELECT id, 'ja-en:n5:u1', 0, 'Unit 1', 'published' FROM s RETURNING id`,
      [course!.id],
    );
    unitId = unit!.id;
    const [lesson] = await sql(
      `INSERT INTO lessons (unit_id, key, position, type, title, status)
       VALUES ($1, 'ja-en:n5:u1:l1', 0, 'vocabulary', 'Lesson 1', 'published') RETURNING id`,
      [unitId],
    );
    itemIds = [];
    sentenceIds = [];
    for (const [written, reading, meaning] of WORDS) {
      const [item] = await sql(
        `INSERT INTO items (course_id, key, type, level_code, data)
         VALUES ($1, $2, 'word', 'N5', $3) RETURNING id`,
        [
          course!.id,
          `ja:word:${written}:${reading}`,
          { written, reading, senses: [{ partsOfSpeech: ['n'], meanings: [meaning] }] },
        ],
      );
      itemIds.push(item!.id);
      // Every sentence is in the challenge pool (FR-057 override).
      const [sentence] = await sql(
        `INSERT INTO sentences (course_id, text, tokens, translation, vocab_level_code,
                                challenge_override)
         VALUES ($1, $2, $3, $4, 'N5', true) RETURNING id`,
        [
          course!.id,
          `${written}を見る。`,
          JSON.stringify(tilesOf(`${written}|を|見る`, item!.id)),
          `I see the ${meaning}.`,
        ],
      );
      sentenceIds.push(sentence!.id);
      await sql(`INSERT INTO sentence_items (sentence_id, item_id) VALUES ($1, $2)`, [
        sentence!.id,
        item!.id,
      ]);
    }
    await sql(
      `INSERT INTO lesson_items (lesson_id, item_id, position)
       SELECT $1, id, ord FROM unnest($2::bigint[]) WITH ORDINALITY AS t(id, ord)`,
      [lesson!.id, itemIds],
    );
  });

  afterEach(async () => {
    await current?.close();
    current = undefined;
  });

  /** A fresh challenge session's exercises. */
  async function challenge(who: Who): Promise<UnitChallengeSession> {
    await sql(`DELETE FROM lesson_sessions`);
    const response = await call(who, 'POST', `/units/${unitId}/challenge`);
    expect(response.statusCode).toBe(200);
    return response.json<UnitChallengeSession>();
  }

  const accepts = (e: SessionExercise) =>
    (e.payload.accept as { text: string }[]).map((a) => a.text);

  it('replaces its generated original in every challenge and review, never both', async () => {
    const { userId, who: learner } = await signIn('learner');
    const { who: admin } = await signIn('admin', 'admin');
    await sql(`INSERT INTO unit_completions (user_id, unit_id) VALUES ($1, $2)`, [userId, unitId]);
    await sql(
      `INSERT INTO lesson_progress (user_id, lesson_id, completed_at, best_accuracy)
       SELECT $1, id, now(), 100 FROM lessons`,
      [userId],
    );

    const first = await challenge(learner);
    const blank = first.exercises.find((e) => e.type === 'fill_blank')!;
    const { sentenceId, itemId } = blank.payload as { sentenceId: number; itemId: number };
    expect(sentenceIds).toContain(sentenceId);
    expect(itemIds).toContain(itemId);

    const filed = await call(learner, 'POST', '/answer-reports', {
      session: { kind: 'lesson', id: first.id },
      exercise: { type: blank.type, payload: blank.payload },
      answer: 'わんこ',
    });
    expect(filed.statusCode).toBe(201);
    const [listed] = (await call(admin, 'GET', '/authoring/reports')).json<AnswerReportPage>()
      .items;
    // The report names the item the challenge made the exercise for (state.itemIds).
    const [{ item_id: reportedItem }] = await sql<{ item_id: number }>(
      `SELECT item_id FROM answer_reports WHERE id = $1`,
      [filed.json().id],
    );
    expect(reportedItem).toBe(itemId);
    // A sentence question whose answer is the written form: that sentence only (#303).
    expect(listed!.acceptScopes).toEqual(['exercise']);
    expect(
      (await call(admin, 'POST', `/authoring/reports/${listed!.id}/accept`, {})).statusCode,
    ).toBe(200);
    const [pin] = await sql<{ item_id: number; payload: { accept: unknown[] } }>(
      `SELECT item_id, payload FROM exercises WHERE origin = 'pinned'`,
    );
    expect(pin!.item_id).toBe(itemId);

    // An author edits the sentence; its new text makes a different generated question.
    const index = sentenceIds.indexOf(sentenceId);
    const [written] = WORDS[index]!;
    await sql(`UPDATE sentences SET text = $2, tokens = $3 WHERE id = $1`, [
      sentenceId,
      `${written}をよく見る。`,
      JSON.stringify(tilesOf(`${written}|を|よく|見る`, itemId)),
    ]);

    const same = (e: SessionExercise) =>
      e.type === 'fill_blank' && e.payload.sentenceId === sentenceId && e.payload.itemId === itemId;
    let served = 0;
    for (let run = 0; run < 15; run++) {
      for (const e of (await challenge(learner)).exercises.filter(same)) {
        expect(e.payload).toEqual(pin!.payload);
        served++;
      }
    }
    expect(served).toBeGreaterThan(0);

    // FR-112: the word's meaning is due; a review's fill the blank of it is the pin.
    await sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'meaning', 2, now() - interval '1 hour')`,
      [userId, itemId],
    );
    served = 0;
    for (let run = 0; run < 30; run++) {
      await sql(`DELETE FROM review_sessions`);
      const response = await call(learner, 'POST', '/reviews/sessions');
      expect(response.statusCode).toBe(200);
      for (const e of response
        .json<ReviewSession>()
        .exercises.filter((x) => x.type === 'fill_blank')) {
        expect(accepts(e)).toContain('わんこ');
        served++;
      }
    }
    expect(served).toBeGreaterThan(0);

    // Once the sentence is archived the pin is detached, and reviews stop asking it.
    await sql(`UPDATE sentences SET archived_at = now() WHERE id = $1`, [sentenceId]);
    for (let run = 0; run < 10; run++) {
      await sql(`DELETE FROM review_sessions`);
      const response = await call(learner, 'POST', '/reviews/sessions');
      expect(response.statusCode).toBe(200);
      const types = response.json<ReviewSession>().exercises.map((e) => e.type);
      expect(types).not.toContain('fill_blank');
    }
  });
});
