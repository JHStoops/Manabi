import { ContentPackError, findBlockedWords } from '@manabi/core';
import type { ContentPack, LanguagePlugin, PackExercise, PackItem, Tile } from '@manabi/core';
import { segmentText } from '@manabi/importers';
import type { Queryable } from '../../db/db';
import { languagePlugins } from '../../plugins';
import { originOf, readPack } from './packFiles';
import { findCourseByKey, findLintItems, findUploadedClipOwners } from './queries';
import type { JsonObject } from './rows';
import { itemDataProblems, objectsIn, packProblems } from './service';
import type { PackProblem } from './service';

// FR-228 content lint (SDD section 13), run by `manabi pack lint <dir>`. The file checks always
// run. The database checks run only when a database is given: stroke data and the items the
// dataset importers create (KANJIDIC2, JMdict, KanjiVG) exist only there, and so do the clips an
// admin uploaded (FR-132): a voiced item or sentence with one needs no reading, so without a
// database every voiced item and sentence needs a reading.

/**
 * The key a sentence goes by: its source and source id when imported, else its text.
 * shortcut: authored sentences with equal text share a key, so one clip voices both; add a unique
 * key if authors repeat a sentence.
 */
const sentenceKey = (s: { source?: string | null; sourceId?: string | null; text: string }) =>
  s.source ? `${s.source}:${s.sourceId}` : s.text;

/** An item key the pack links to, and where. */
interface Link {
  key: string;
  label: string;
  at: object;
  field: string | number;
}

/**
 * FR-237: every string field in a pack payload, with its object (or array) and field, outside
 * tiles and item keys, and leaving out answer text whose tiles are checked instead.
 */
export function textFields(value: unknown): { at: object; field: string | number; text: string }[] {
  if (typeof value !== 'object' || value === null) return [];
  if (!Array.isArray(value) && 'surface' in value) return [];
  const tiled = !Array.isArray(value) && Array.isArray((value as JsonObject).tiles);
  return Object.entries(value).flatMap(([k, v]) => {
    const field = Array.isArray(value) ? Number(k) : k;
    if (typeof v !== 'string') return textFields(v);
    return field === 'item' || (tiled && field === 'text') ? [] : [{ at: value, field, text: v }];
  });
}

function format(p: PackProblem): string {
  const origin = p.at && originOf(p.at, p.field);
  return origin ? `${origin}: ${p.message}` : p.message;
}

/** A missing reading; `voice` is whose uploaded clip would speak instead (FR-132). */
type Problem = PackProblem & { voice?: string };

/** A pack being linted, and what several checks ask of it. */
interface Linted {
  pack: ContentPack;
  plugin: LanguagePlugin;
  blocked: ReadonlySet<string>;
  /** The pack's sentences and those of its stories, which are checked alike (FR-253). */
  sentences: (ContentPack['sentences'][number] | StorySentence)[];
  /** The items whose data is in the pack, by key; the database has the data of the others. */
  authored: ReadonlyMap<string, PackItem>;
}
type StorySentence = NonNullable<ContentPack['stories']>[number]['paragraphs'][number][number];

/** The units in path order: by section, then as the pack lists them. */
function unitsInOrder(pack: ContentPack) {
  const sectionOrder = new Map(pack.course.sections.map((s, i) => [s.key, i]));
  return [...pack.units].sort(
    (a, b) => (sectionOrder.get(a.section) ?? 0) - (sectionOrder.get(b.section) ?? 0),
  );
}

/** FR-237: blocked words in sentences, and sentences no audio can be made from. */
function sentenceProblems({ plugin, blocked, sentences }: Linted): Problem[] {
  const problems: Problem[] = [];
  for (const s of sentences) {
    const at = { at: s, field: 'tiles' };
    // FR-237: imported sentences with a blocked word are skipped at import; authored ones are reported.
    if (!('source' in s) || s.source === null) {
      for (const word of findBlockedWords(s.tiles, blocked))
        problems.push({ message: `sentence "${s.text}": blocked word ${word}`, ...at });
    }
    // shortcut: a reading only has to be non-empty, not kana, since no plugin member says what
    // TTS can read; add one if authors put kanji in tile readings.
    if (plugin.readingOf(s.tiles) === '') {
      const message = `sentence "${s.text}": no reading to generate audio from`;
      problems.push({ message, ...at, voice: `sentence:${sentenceKey(s)}` });
    }
  }
  return problems;
}

/** FR-237: blocked words in an exercise's tiles or text, segmented as import segments answers. */
async function blockedInExercise(
  { plugin, blocked }: Linted,
  e: PackExercise,
  label: string,
): Promise<Problem[]> {
  const problems: Problem[] = [];
  const tiles = objectsIn(e.payload, (o) => typeof o.surface === 'string') as Tile[];
  for (const tile of tiles) {
    for (const word of findBlockedWords([tile], blocked))
      problems.push({ message: `${label}: blocked word ${word}`, at: tile, field: 'surface' });
  }
  for (const { at, field, text } of textFields(e.payload)) {
    for (const word of findBlockedWords(await segmentText(plugin, text), blocked))
      problems.push({ message: `${label}: blocked word ${word} in "${text}"`, at, field });
  }
  return problems;
}

/**
 * FR-048: an exercise (its tiles included) uses only items taught in its lesson or an earlier one
 * on the path (section, unit, lesson order). As listTaughtItems, an earlier lesson teaches only
 * once it and its unit are published. With each exercise, its blocked words.
 */
async function lessonProblems(linted: Linted): Promise<Problem[]> {
  const problems: Problem[] = [];
  const taught = new Set<string>();
  for (const unit of unitsInOrder(linted.pack)) {
    for (const lesson of unit.lessons) {
      const here = new Set([...taught, ...lesson.items]);
      // FR-041, FR-048 (#270): a refresher re-presents an item an earlier published lesson taught.
      lesson.refresherItems?.forEach((key, i, at) => {
        if (!taught.has(key)) {
          const message = `lesson ${lesson.key} refresher ${key} is not taught in an earlier published lesson`;
          problems.push({ message, at, field: i });
        }
      });
      for (const e of lesson.exercises) {
        const label = `lesson ${lesson.key} exercise ${e.key}`;
        for (const ref of objectsIn(e.payload, (o) => typeof o.item === 'string')) {
          if (!here.has(ref.item as string)) {
            const message = `${label}: item ${ref.item as string} is not taught in this lesson or an earlier published one`;
            problems.push({ message, at: ref, field: 'item' });
          }
        }
        problems.push(...(await blockedInExercise(linted, e, label)));
      }
      if (unit.status === 'published' && lesson.status === 'published')
        lesson.items.forEach((key) => taught.add(key));
    }
  }
  return problems;
}

/** FR-240: voiced items of the pack with nothing to speak (a Japanese word's kana reading). */
const readingProblems = ({ plugin, authored }: Linted): Problem[] =>
  [...authored.values()]
    .filter(
      (item) =>
        plugin.voicedItemTypes.includes(item.type) &&
        !plugin.itemReading({ type: item.type, data: item.data ?? {}, overrides: item.overrides }),
    )
    .map((item) => ({
      message: `item ${item.key}: no reading to generate audio from`,
      at: item,
      voice: `item:${item.key}`,
    }));

/** Every item key the pack links to, and where. */
function linksOf({ pack, sentences }: Linted): Link[] {
  const links: Link[] = [];
  for (const lesson of pack.units.flatMap((u) => u.lessons)) {
    const label = `lesson ${lesson.key}`;
    lesson.items.forEach((key, i) => links.push({ key, label, at: lesson.items, field: i }));
    lesson.refresherItems?.forEach((key, i, at) =>
      links.push({ key, label: `${label} refresher`, at, field: i }),
    );
  }
  for (const s of sentences) {
    for (const tile of s.tiles) {
      if (tile.item)
        links.push({ key: tile.item, label: `sentence "${s.text}" tile`, at: tile, field: 'item' });
    }
    const label = `sentence "${s.text}" grammar`;
    s.grammar.forEach((key, i) => links.push({ key, label, at: s.grammar, field: i }));
  }
  for (const item of pack.items) {
    const { related } = item;
    const label = `item ${item.key} related`;
    related?.forEach((key, i) => links.push({ key, label, at: related, field: i }));
  }
  return links;
}

/** What the database has of a pack's course. */
interface Stored {
  /** Its items that the pack links to or lists, by key. */
  rows: ReadonlyMap<string, Awaited<ReturnType<typeof findLintItems>>[number]>;
  /** Whose clips an admin uploaded (FR-132), as `Problem.voice`. */
  clipped: ReadonlySet<string>;
}

async function readStored(
  db: Queryable,
  courseId: number,
  pack: ContentPack,
  links: readonly Link[],
): Promise<Stored> {
  const keys = [...new Set([...links.map((l) => l.key), ...pack.items.map((i) => i.key)])];
  const rows = new Map((await findLintItems(db, courseId, keys)).map((r) => [r.key, r]));
  // shortcut: a clip recorded for an older reading counts too (text_hash is not compared); check it
  // if lint should then ask for the new reading or recording.
  const clipped = new Set(
    (await findUploadedClipOwners(db, courseId)).map((r) =>
      r.item_key === null
        ? `sentence:${sentenceKey({ ...r, sourceId: r.source_id })}`
        : `item:${r.item_key}`,
    ),
  );
  return { rows, clipped };
}

/** Items only the database has: links to them must resolve. */
const linkProblems = ({ authored }: Linted, { rows }: Stored, links: readonly Link[]): Problem[] =>
  links
    .filter((link) => !authored.has(link.key) && !rows.has(link.key))
    .map((link) => ({ message: `${link.label}: no item ${link.key} in the course`, ...link }));

/** The items the pack only overrides, by key. */
const overriddenItems = (pack: ContentPack) =>
  new Map(pack.items.filter((i) => !i.data).map((i) => [i.key, i]));

/** Overrides need their item, and data that still fits it. */
function overrideProblems({ pack, plugin }: Linted, { rows }: Stored): Problem[] {
  const problems: Problem[] = [];
  for (const item of overriddenItems(pack).values()) {
    const row = rows.get(item.key);
    // As setImportedItemOverrides: only an item a dataset importer created takes overrides.
    if (row?.type !== item.type || row.source === null) {
      const message = `item ${item.key}: no imported ${item.type} item with this key`;
      problems.push({ message, at: item, field: 'key' });
    } else {
      for (const message of itemDataProblems(plugin, item, row.data))
        problems.push({ message, at: item, field: 'overrides' });
    }
  }
  return problems;
}

/** Stroke data (FR-077) of every item the pack lists or links to, and readings of the database's. */
function storedItemProblems(
  { pack, plugin, authored }: Linted,
  { rows, clipped }: Stored,
  links: readonly Link[],
): Problem[] {
  // Where to report an item only the database has: its overrides, or else the first link to it.
  const where = new Map<string, Pick<Problem, 'at' | 'field'>>();
  for (const { key, at, field } of links) if (!where.has(key)) where.set(key, { at, field });
  const overridden = overriddenItems(pack);
  for (const item of overridden.values()) where.set(item.key, { at: item, field: 'overrides' });

  const items: (Pick<Problem, 'at' | 'field'> & { key: string; type: string; data: JsonObject })[] =
    [
      ...[...authored.values()].map((i) => ({ ...i, data: { ...i.data, ...i.overrides }, at: i })),
      ...[...rows.values()]
        .filter((r) => !authored.has(r.key))
        .map((r) => ({
          ...r,
          data: { ...r.data, ...(overridden.get(r.key)?.overrides ?? r.overrides) },
          ...where.get(r.key),
        })),
    ];
  const problems: Problem[] = [];
  for (const { key, type, data, at, field } of items) {
    // FR-077: a character item is one whose data has a `character`, as the stroke import finds them.
    const { character } = data;
    if (
      plugin.features.strokeDrawing &&
      typeof character === 'string' &&
      !rows.get(key)?.has_strokes
    ) {
      const message = `item ${key}: no stroke data for ${character} (import the pack, then the course's stroke data)`;
      problems.push({ message, at, field });
    }
    if (
      plugin.voicedItemTypes.includes(type) &&
      !authored.has(key) &&
      !plugin.itemReading({ type, data, overrides: {} }) &&
      !clipped.has(`item:${key}`)
    )
      problems.push({ message: `item ${key}: no reading to generate audio from`, at, field });
  }
  return problems;
}

/**
 * Every problem in the pack as `file:line: message`, in check order; empty when clean. `source`:
 * the pack's folder, or the pack as readPack returned it.
 */
export async function lintPack(
  source: string | ContentPack,
  db: Queryable | null,
): Promise<string[]> {
  let pack: ContentPack;
  try {
    pack = typeof source === 'string' ? await readPack(source) : source;
  } catch (err) {
    if (err instanceof ContentPackError) return err.problems;
    throw err;
  }
  const { course } = pack;
  if (!languagePlugins.has(course.plugin)) return packProblems(pack).map(format);
  const linted: Linted = {
    pack,
    plugin: languagePlugins.get(course.plugin),
    blocked: new Set(pack.blockedWords),
    sentences: [...pack.sentences, ...(pack.stories ?? []).flatMap((st) => st.paragraphs.flat())],
    authored: new Map(pack.items.filter((i) => i.data).map((i) => [i.key, i])),
  };
  const inFiles: Problem[] = [
    ...packProblems(pack),
    ...sentenceProblems(linted),
    ...(await lessonProblems(linted)),
    ...readingProblems(linted),
  ];
  if (!db) return inFiles.map(format);

  const row = await findCourseByKey(db, course.key);
  if (!row) {
    const message = `course ${course.key} is not in the database: import the pack and the datasets first`;
    return [...inFiles, { message, at: course, field: 'key' }].map(format);
  }
  const links = linksOf(linted);
  const stored = await readStored(db, row.id, pack, links);
  return [
    ...inFiles.filter((p) => !p.voice || !stored.clipped.has(p.voice)),
    ...linkProblems(linted, stored, links),
    ...overrideProblems(linted, stored),
    ...storedItemProblems(linted, stored, links),
  ].map(format);
}

/**
 * FR-253: level warnings, which `pack lint` prints but does not count. A story's tile items and
 * grammar should be taught by a published lesson of a published unit up to its recommended unit
 * (path order, as the FR-048 check). Empty when the pack cannot be read: lintPack reports that.
 */
export async function lintWarnings(source: string | ContentPack): Promise<string[]> {
  let pack: ContentPack;
  try {
    pack = typeof source === 'string' ? await readPack(source) : source;
  } catch (err) {
    if (err instanceof ContentPackError) return [];
    throw err;
  }
  const units = unitsInOrder(pack);
  const warnings: PackProblem[] = [];
  for (const story of pack.stories ?? []) {
    const taught = new Set<string>();
    const upTo = units.findIndex((u) => u.key === story.recommendedFrom);
    // An unknown unit is a problem lintPack reports.
    if (upTo < 0) continue;
    for (const unit of units.slice(0, upTo + 1)) {
      if (unit.status !== 'published') continue;
      for (const lesson of unit.lessons) {
        if (lesson.status === 'published') lesson.items.forEach((key) => taught.add(key));
      }
    }
    for (const s of story.paragraphs.flat()) {
      const warn = (key: string, at: object, field: string | number) => {
        if (taught.has(key)) return;
        const message = `story ${story.key} sentence "${s.text}": ${key} is not taught by ${story.recommendedFrom}`;
        warnings.push({ message, at, field });
      };
      for (const tile of s.tiles) if (tile.item) warn(tile.item, tile, 'item');
      s.grammar.forEach((key, i) => warn(key, s.grammar, i));
    }
  }
  return warnings.map((w) => `warning: ${format(w)}`);
}
