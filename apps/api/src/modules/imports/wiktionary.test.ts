import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { query } from '../../db/db';
import { languagePlugins } from '../../plugins';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { findItemByKey } from '../../test/fixtures';
import { insertCourse, setItemOverrides } from '../content/queries';
import { searchEntries } from '../dictionary/queries';
import { importLevelLists, importWiktionary } from './service';

const FIXTURE = join(__dirname, '../../../../../packages/importers/fixtures/wiktionary-es');

describeWithDb('importWiktionary (#525, FR-226, FR-234, FR-263, NFR-62)', () => {
  const pool = useTestDatabase();
  let dir: string;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'wiktionary-'));
    const read = (name: string) => readFile(join(FIXTURE, name));
    await writeFile(join(dir, 'manifest.json'), await read('manifest.json'));
    await writeFile(join(dir, 'entries.jsonl.gz'), gzipSync(await read('entries.jsonl')));
    await writeFile(join(dir, 'forms.tsv.gz'), gzipSync(await read('forms.tsv')));
  });
  afterAll(() => rm(dir, { recursive: true }));

  async function seed(language = 'es', title = 'Spanish'): Promise<number> {
    const course = await insertCourse(pool(), {
      key: `${language}-en`,
      targetLang: language,
      baseLang: 'en',
      plugin: language,
      title: `${title} for English speakers`,
    });
    return course.id;
  }

  const list = (courseId: number, level: string, words: string[], table = 'level_list_words') =>
    query(
      pool(),
      `INSERT INTO ${table} (course_id, level_code, written, reading)
       SELECT $1, $2, w, w FROM unnest($3::text[]) AS w`,
      [courseId, level, words],
    );

  async function search(courseId: number, text: string, language = 'es'): Promise<string[]> {
    const meaning = languagePlugins.get(language).searchKey(text);
    const page = { courseId, commonOnly: false, limit: 20, offset: 0 };
    return (await searchEntries(pool(), { ...page, forms: [meaning], meaning, text })).map(
      (e) => e.written,
    );
  }

  it('imports the wanted words with their level and fills the dictionary, repeatably', async () => {
    const courseId = await seed();
    await list(courseId, 'A1', ['gato', 'comer', 'hablar', 'zzz']);
    await list(courseId, 'A2', ['sin embargo'], 'supplementary_words');

    const first = await importWiktionary(pool(), { courseKey: 'es-en', dir });
    expect(first).toEqual({
      datasetVersion: '2026-12-23',
      licence: 'CC BY-SA 4.0',
      attribution: expect.stringContaining('Wiktionary'),
      added: 4,
      updated: 0,
      skipped: 0,
      skippedOwned: [],
      unmatched: [{ level: 'A1', written: 'zzz', reading: 'zzz' }],
      dictionary: { added: 14, updated: 0, removed: 0 },
    });
    expect(await findItemByKey(pool(), 'es:word:gato')).toMatchObject({
      type: 'word',
      level_code: 'A1',
      source: 'wiktionary',
      dataset_version: '2026-12-23',
      data: { written: 'gato', gender: 'm', feminine: 'gata', plural: 'gatos' },
    });
    expect((await findItemByKey(pool(), 'es:word:sin_embargo'))?.level_code).toBe('A2');

    const again = await importWiktionary(pool(), { courseKey: 'es-en', dir });
    expect(again).toMatchObject({
      added: 0,
      updated: 0,
      skipped: 4,
      dictionary: { added: 0, updated: 0, removed: 0 },
    });
    const runs = await query<{ importer: string; status: string }>(
      pool(),
      `SELECT importer, status FROM import_runs ORDER BY id`,
    );
    expect(runs).toEqual([1, 2].map(() => ({ importer: 'wiktionary', status: 'succeeded' })));
  });

  it("keeps an author's override", async () => {
    const courseId = await seed();
    await list(courseId, 'A1', ['gato']);
    await importWiktionary(pool(), { courseKey: 'es-en', dir });
    const overrides = { senses: [{ partsOfSpeech: ['noun'], meanings: ['kitty'] }] };
    await setItemOverrides(pool(), 'es:word:gato', overrides);
    await importWiktionary(pool(), { courseKey: 'es-en', dir });
    expect(await findItemByKey(pool(), 'es:word:gato')).toMatchObject({ overrides });
  });

  it('finds a word by any form, without accents, and by its meaning (FR-263)', async () => {
    const courseId = await seed();
    await list(courseId, 'A1', ['comer', 'hablar', 'casa']);
    await importWiktionary(pool(), { courseKey: 'es-en', dir });

    expect(await search(courseId, 'hablo')).toEqual(['hablar']);
    expect(await search(courseId, 'háblame')).toEqual(['hablar']);
    expect(await search(courseId, 'cafe')).toEqual(['café']);
    expect((await search(courseId, 'coffee'))[0]).toBe('café');
    // The word written so comes before a course word that has it as a form.
    expect((await search(courseId, 'como')).slice(0, 2)).toEqual(['como', 'comer']);
    // Rough words only by their own form.
    expect(await search(courseId, 'shit')).toEqual([]);
    expect(await search(courseId, 'mierda')).toEqual(['mierda']);
  });

  it('asks for the level lists first, and records the failed run', async () => {
    await seed();
    await expect(importWiktionary(pool(), { courseKey: 'es-en', dir })).rejects.toThrow(
      /level-list import first/,
    );
    const [run] = await query<{ status: string }>(pool(), `SELECT status FROM import_runs`);
    expect(run).toEqual({ status: 'failed' });
  });

  it("imports the committed dictionary of the course's language", async () => {
    const courseId = await seed();
    await importLevelLists(pool(), { courseKey: 'es-en' });
    // Autovacuum may analyze the tables while the import is open, and then takes them for empty.
    // Linking the words must stay fast when that happens.
    const autovacuum = setInterval(() => {
      void query(pool(), 'ANALYZE items, dictionary_entries').catch(() => undefined);
    }, 1000);
    const summary = await importWiktionary(pool(), { courseKey: 'es-en' }).finally(() =>
      clearInterval(autovacuum),
    );
    expect(summary).toMatchObject({ added: 7461, skipped: 0, unmatched: [] });
    expect((summary.dictionary as { added: number }).added).toBeGreaterThan(90_000);
    expect((await search(courseId, 'hablo'))[0]).toBe('hablar');
    expect(await search(courseId, 'dímelo')).toContain('decir');
    // Reference data only: nothing is taught or reviewed by an import.
    const [progress] = await query<{ n: number }>(
      pool(),
      `SELECT count(*)::int AS n FROM item_progress`,
    );
    expect(progress).toEqual({ n: 0 });
  }, 120_000);

  it('imports the committed Russian dictionary, and a second time changes nothing (#565)', async () => {
    const courseId = await seed('ru', 'Russian');
    await importLevelLists(pool(), { courseKey: 'ru-en' });
    const first = await importWiktionary(pool(), { courseKey: 'ru-en' });
    expect(first).toMatchObject({ added: 9636, skipped: 0, unmatched: [] });
    expect(await findItemByKey(pool(), 'ru:word:книга')).toMatchObject({
      level_code: 'A1',
      data: { stressed: 'кни́га', gender: 'f' },
    });
    // An inflected form, one with е for ё, and an English meaning.
    expect((await search(courseId, 'книгу', 'ru'))[0]).toBe('книга');
    expect((await search(courseId, 'идет', 'ru'))[0]).toBe('идти');
    expect(await search(courseId, 'book', 'ru')).toContain('книга');
    expect(await importWiktionary(pool(), { courseKey: 'ru-en' })).toMatchObject({
      added: 0,
      updated: 0,
      dictionary: { added: 0, updated: 0, removed: 0 },
    });
  }, 240_000);
});
