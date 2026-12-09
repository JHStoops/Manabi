import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { attributionPartSchema } from '@manabi/core';
import { query } from '../db/db';
import { describeWithDb, useTestDatabase } from '../test/db';
import { seedCourse, seedLesson, seedUser } from '../test/fixtures';

// #357: migration 0026 removes attribution and credit URLs that are not http(s). The migration has
// already run on the test database; its statements are run again here on rows seeded as they
// could have been stored before the rule, twice, to show it is idempotent.

const MIGRATION = join(__dirname, '../../migrations/0026_safe_content_urls.sql');

const part = (url: string) => ({
  sourceId: '1',
  owner: 'someone',
  url,
  licence: 'CC BY 2.0 FR',
  datasetVersion: '2026-10-01',
});
const GOOD = 'https://tatoeba.org/en/sentences/show/1';
const BAD = "javascript:fetch('/api/v1/me')";

describeWithDb('migration 0026 (safe content URLs)', () => {
  const pool = useTestDatabase();
  const sql = <R extends object>(text: string, params: unknown[] = []) =>
    query<R>(pool(), text, params);

  it('nulls non-http(s) URLs in stories, sentence attributions and saved sessions', async () => {
    const courseId = await seedCourse(pool());
    const { lessonId, unitId } = await seedLesson(pool(), courseId);
    const story = `INSERT INTO stories (course_id, key, title, recommended_unit_id, source, licence, url)
                   VALUES ($1, $2, 'T', $3, 'S', 'L', $4)`;
    await sql(story, [courseId, 'ja-en:story:bad', unitId, 'data:text/html,hi']);
    await sql(story, [courseId, 'ja-en:story:good', unitId, 'HTTPS://example.com/s']);
    await sql(story, [courseId, 'ja-en:story:none', unitId, null]);

    const sentence = `INSERT INTO sentences (course_id, text, translation, source, source_id, attribution)
                      VALUES ($1, $2, 'x', 'tatoeba', $2, $3)`;
    const mixed = { sentence: part(BAD), translation: part(GOOD), otherTranslationIds: ['9'] };
    await sql(sentence, [courseId, 'mixed', mixed]);
    await sql(sentence, [courseId, 'good', { sentence: part(GOOD), translation: part(GOOD) }]);
    await sql(`INSERT INTO sentences (course_id, text, translation) VALUES ($1, 'authored', 'x')`, [
      courseId,
    ]);

    const credit = {
      source: 'tatoeba',
      attribution: mixed,
      edited: false,
      translationEdited: true,
    };
    // A `url` outside an attribution (here a made-up media link) is not a credit: left alone.
    const state = {
      cards: [
        {
          examples: [
            { text: 'a', credit },
            { text: 'b', credit: null },
          ],
        },
      ],
      media: { url: '/media/clip.mp3' },
    };
    const learner = await seedUser(pool());
    await sql(
      `INSERT INTO lesson_sessions (user_id, lesson_id, state, expires_at)
       VALUES ($1, $2, $3, now() + interval '1 day')`,
      [learner.id, lessonId, state],
    );
    await sql(
      `INSERT INTO review_sessions (user_id, state, expires_at)
       VALUES ($1, $2, now() + interval '1 day')`,
      [learner.id, { exercises: [{ credit }] }],
    );

    const migration = await readFile(MIGRATION, 'utf8');
    await sql(migration);
    await sql(migration);

    expect(await sql(`SELECT key, url FROM stories ORDER BY key`)).toEqual([
      { key: 'ja-en:story:bad', url: null },
      { key: 'ja-en:story:good', url: 'HTTPS://example.com/s' },
      { key: 'ja-en:story:none', url: null },
    ]);
    const cleaned = { ...mixed, sentence: { ...part(BAD), url: null } };
    expect(await sql(`SELECT text, attribution FROM sentences ORDER BY id`)).toEqual([
      { text: 'mixed', attribution: cleaned },
      { text: 'good', attribution: { sentence: part(GOOD), translation: part(GOOD) } },
      { text: 'authored', attribution: null },
    ]);
    // What remains is valid for the API again.
    expect(attributionPartSchema.safeParse(cleaned.sentence).success).toBe(true);
    const cleanedCredit = { ...credit, attribution: cleaned };
    expect(await sql(`SELECT state FROM lesson_sessions`)).toEqual([
      {
        state: {
          cards: [
            {
              examples: [
                { text: 'a', credit: cleanedCredit },
                { text: 'b', credit: null },
              ],
            },
          ],
          media: { url: '/media/clip.mp3' },
        },
      },
    ]);
    expect(await sql(`SELECT state FROM review_sessions`)).toEqual([
      { state: { exercises: [{ credit: cleanedCredit }] } },
    ]);
  });
});
