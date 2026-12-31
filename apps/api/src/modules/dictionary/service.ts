import type {
  DictionaryEntry,
  DictionaryEntryDetail,
  DictionaryPage,
  DictionaryQuery,
} from '@manabi/core';
import type { DictionaryImport } from '@manabi/importers';
import type { Queryable } from '../../db/db';
import { languagePlugins } from '../../plugins';
import { AppError } from '../../errors';
import type { AuthContext } from '../auth/service';
import { decodeCursor, encodeCursor, visibleCourse } from '../library/service';
import * as q from './queries';

// The full dictionary (FR-263, FR-264, #517): filled by the dictionary dataset's import, read by
// the Dictionary page and a character's page.

function toEntry(row: q.EntryRow): DictionaryEntry {
  // A crude sense shows only when the learner searched the word itself.
  const { senses, ...data } = row.data;
  return {
    id: row.id,
    sourceId: row.source_id,
    written: row.written,
    reading: row.reading,
    ...data,
    senses: row.exact_form ? senses : senses.filter((s) => !s.crude),
    common: row.common,
    item:
      row.item_key === null
        ? null
        : { id: row.item_id!, key: row.item_key, levelCode: row.item_level },
  };
}

/** One page of a search, or of the words written with a character. */
export async function listDictionary(
  db: Queryable,
  auth: AuthContext,
  query: DictionaryQuery,
): Promise<DictionaryPage> {
  const course = await visibleCourse(db, auth, query.courseId);
  // The order has no single key, so the cursor holds how many entries came before.
  const offset = query.cursor === undefined ? 0 : decodeCursor(query.cursor);
  const page = {
    courseId: course.id,
    commonOnly: query.words === 'common',
    limit: query.limit + 1,
    offset,
  };
  let rows: q.EntryRow[];
  if (query.character !== undefined) {
    rows = await q.listCharacterEntries(db, { ...page, character: query.character });
  } else {
    const text = query.q ?? '';
    const plugin = languagePlugins.forCourse(course);
    const meaning = plugin.searchKey(text);
    const forms = plugin.searchForms?.(text) ?? [meaning].filter(Boolean);
    // A query that folds to nothing ("-") matches nothing.
    if (meaning === '') return { items: [], nextCursor: null };
    rows = await q.searchEntries(db, { ...page, forms, meaning, text });
  }
  return {
    items: rows.slice(0, query.limit).map(toEntry),
    nextCursor: rows.length > query.limit ? encodeCursor(offset + query.limit) : null,
  };
}

/** One entry of the course by its dataset id, with its example sentences. */
export async function getEntry(
  db: Queryable,
  auth: AuthContext,
  courseId: number,
  sourceId: string,
): Promise<DictionaryEntryDetail> {
  const course = await visibleCourse(db, auth, courseId);
  const row = await q.findEntry(db, course.id, sourceId);
  if (!row) throw new AppError('not_found', 'Entry not found');
  // FR-263: crude senses stay out, unless all are (then the exact form is the only way to find it).
  const entry = toEntry({ ...row, exact_form: row.data.senses.every((s) => s.crude) });
  return {
    entry,
    sentences: await q.listEntrySentences(db, course.id, [entry.written, ...entry.spellings]),
  };
}

/**
 * Stores every entry `read` streams, in the caller's transaction: upserts them, deletes those the
 * dataset dropped and links the course's words (`items`) to theirs.
 */
export async function storeDictionary(
  db: Queryable,
  {
    course,
    read,
    items,
  }: {
    course: { id: number; plugin: string };
    read: (store: (batch: DictionaryImport[]) => Promise<void>) => Promise<void>;
    items: { key: string; entryId: string }[];
  },
): Promise<{ added: number; updated: number; removed: number }> {
  const plugin = languagePlugins.get(course.plugin);
  const fold = (terms: string[]) => [...new Set(terms.map(plugin.searchKey).filter(Boolean))];
  const counts = { added: 0, updated: 0 };
  const seen: string[] = [];
  await read(async (batch) => {
    const stored = await q.upsertEntries(
      db,
      course.id,
      batch.map((e) => ({ ...e, forms: fold(e.forms), meanings: fold(e.meanings) })),
    );
    counts.added += stored.added;
    counts.updated += stored.updated;
    seen.push(...batch.map((e) => e.sourceId));
  });
  const removed = await q.deleteEntriesExcept(db, course.id, seen);
  await q.analyzeForLinks(db);
  await q.linkItems(db, course.id, items);
  return { ...counts, removed };
}
