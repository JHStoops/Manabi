import { SaxesParser } from 'saxes';
import type { DictionaryData } from '@manabi/core';
import { wordKey } from '@manabi/lang-ja';
import type { WordData } from '@manabi/lang-ja';
import type { ImportedItem, ParsedDataset } from './kanjidic2';
import type { LevelWord } from './levelLists';

export interface ParsedJmdict extends ParsedDataset<WordData> {
  /** Each imported word's key with its list level. */
  levels: { key: string; level: string }[];
  /** Wanted words with no JMdict entry. */
  unmatched: LevelWord[];
  /**
   * Word key and `ja:kanji:<char>` for each distinct character of the written form; the import
   * links only those with a kanji item, so kana never link.
   */
  links: { from: string; to: string }[];
  /** FR-263: the JMdict entry (ent_seq) each imported word came from. */
  entries: { key: string; entryId: string }[];
}

interface Entry {
  id: string;
  /** `hidden`: a search-only form (sK, sk), which is not for showing. */
  kebs: { text: string; pri: boolean; hidden: boolean }[];
  rebs: { text: string; pri: boolean; hidden: boolean; noKanji: boolean; restr: string[] }[];
  senses: { stagk: string[]; stagr: string[]; pos: string[]; misc: string[]; glosses: string[] }[];
}

/**
 * Streams JMdict XML, yielding its entries in batches of the chunks they arrive in, and returns
 * the date in its header.
 */
async function* readEntries(input: AsyncIterable<string>): AsyncGenerator<Entry[], string> {
  const parser = new SaxesParser();
  let version = '';
  let text = '';
  let entry: Entry = { id: '', kebs: [], rebs: [], senses: [] };
  let read: Entry[] = [];

  // JMdict declares its part-of-speech and misc codes as entities in the DOCTYPE. Each expands
  // to its own name, so `&v5u;` reads as the code `v5u`, not its English description.
  parser.on('doctype', (doctype) => {
    for (const [, name] of doctype.matchAll(/<!ENTITY\s+(\S+)\s+"[^"]*">/g)) {
      parser.ENTITIES[name!] = name!;
    }
  });
  parser.on('comment', (comment) => {
    version ||= /JMdict created: (\S+)/.exec(comment)?.[1] ?? '';
  });
  parser.on('opentag', ({ name }) => {
    text = '';
    if (name === 'entry') entry = { id: '', kebs: [], rebs: [], senses: [] };
    else if (name === 'k_ele') entry.kebs.push({ text: '', pri: false, hidden: false });
    else if (name === 'r_ele') {
      entry.rebs.push({ text: '', pri: false, hidden: false, noKanji: false, restr: [] });
    } else if (name === 'sense') {
      entry.senses.push({ stagk: [], stagr: [], pos: [], misc: [], glosses: [] });
    }
  });
  parser.on('text', (chunk) => {
    text += chunk;
  });
  parser.on('closetag', ({ name, attributes }) => {
    const keb = entry.kebs.at(-1);
    const reb = entry.rebs.at(-1);
    const sense = entry.senses.at(-1);
    if (name === 'ent_seq') entry.id = text;
    else if (name === 'keb') keb!.text = text;
    else if (name === 'ke_pri') keb!.pri = true;
    else if (name === 'ke_inf') keb!.hidden ||= text === 'sK';
    else if (name === 're_inf') reb!.hidden ||= text === 'sk';
    else if (name === 'reb') reb!.text = text;
    else if (name === 're_pri') reb!.pri = true;
    else if (name === 're_nokanji') reb!.noKanji = true;
    else if (name === 're_restr') reb!.restr.push(text);
    else if (name === 'stagk') sense!.stagk.push(text);
    else if (name === 'stagr') sense!.stagr.push(text);
    else if (name === 'pos') sense!.pos.push(text);
    else if (name === 'misc') sense!.misc.push(text);
    else if (name === 'gloss' && [undefined, 'eng'].includes(attributes['xml:lang'] as string)) {
      sense!.glosses.push(text);
    } else if (name === 'entry') {
      // A sense without parts of speech takes the previous sense's.
      entry.senses.forEach((s, i) => {
        if (s.pos.length === 0 && i > 0) s.pos = entry.senses[i - 1]!.pos;
      });
      read.push(entry);
    }
  });

  for await (const chunk of input) {
    parser.write(chunk);
    if (read.length > 0) yield read;
    read = [];
  }
  parser.close();
  if (!version) throw new Error('JMdict: no "JMdict created" date in the header');
  return version;
}

/** Runs `each` on every batch and gives back the generator's return value. */
async function forEachBatch<T, R>(
  batches: AsyncGenerator<T, R>,
  each: (batch: T) => void | Promise<void>,
): Promise<R> {
  for (;;) {
    const { done, value } = await batches.next();
    if (done) return value;
    await each(value);
  }
}

/**
 * FR-226, SDD section 10 step 3: streams JMdict XML (pass `createReadStream(file, 'utf8')`) and
 * returns one word item per wanted level-list word (kana-only words have the reading as their
 * written form) it finds, keyed `ja:word:<written>:<reading>` (DR-02).
 *
 * An entry matches when the written form is one of its kanji spellings and the reading one of the
 * readings allowed with it, or, for a kana-only word, when the reading is one of its readings.
 * Of several matching entries the best is kept: for a kana-only word, one with no kanji spelling
 * or usually written in kana scores 2; a priority-marked (common) spelling or reading scores 1;
 * ties keep the first in the file. The word keeps every sense allowed for its spelling and reading
 * (`stagk`, `stagr`), in JMdict order, each with its English glosses and part-of-speech codes (a
 * sense without any repeats the last ones given, as JMdict defines), and the entry's other kanji
 * spellings that share its reading and one of those senses (FR-235).
 */
export async function parseJmdict(
  input: AsyncIterable<string>,
  wanted: LevelWord[],
): Promise<ParsedJmdict> {
  const byForm = new Map<string, LevelWord[]>();
  for (const word of wanted) {
    byForm.set(word.written, [...(byForm.get(word.written) ?? []), word]);
  }
  const best = new Map<string, { score: number; level: string; entryId: string; data: WordData }>();
  function match({ id, kebs, rebs, senses }: Entry): void {
    const forms = new Set([...kebs, ...rebs].map((element) => element.text));
    for (const word of [...forms].flatMap((form) => byForm.get(form) ?? [])) {
      const kanaOnly = word.written === word.reading;
      const keb = kebs.find((k) => k.text === word.written);
      const reb = rebs.find(
        (r) =>
          r.text === word.reading &&
          (kanaOnly || (keb && !r.noKanji && (r.restr.length === 0 || r.restr.includes(keb.text)))),
      );
      if (!reb || (!kanaOnly && !keb)) continue;
      // A kana-only word has no kanji spelling to restrict senses by.
      const allowed = senses.filter(
        (s) =>
          (kanaOnly || s.stagk.length === 0 || s.stagk.includes(word.written)) &&
          (s.stagr.length === 0 || s.stagr.includes(word.reading)) &&
          s.glosses.length > 0,
      );
      if (allowed.length === 0) continue;
      const usuallyKana = kebs.length === 0 || senses[0]!.misc.includes('uk');
      const score = (kanaOnly && usuallyKana ? 2 : 0) + ((keb ?? reb).pri ? 1 : 0);
      const key = wordKey(word);
      if ((best.get(key)?.score ?? -1) >= score) continue;
      // FR-235 (#147): the entry's other kanji spellings read the same way and sharing one of the
      // word's senses (ご飯 for 御飯; not 遭う for 逢う).
      const spellings = kebs
        .map((k) => k.text)
        .filter(
          (k) =>
            k !== word.written &&
            !reb.noKanji &&
            (reb.restr.length === 0 || reb.restr.includes(k)) &&
            allowed.some((s) => s.stagk.length === 0 || s.stagk.includes(k)),
        );
      best.set(key, {
        score,
        level: word.level,
        entryId: id,
        data: {
          written: word.written,
          reading: word.reading,
          ...(spellings.length > 0 && { spellings }),
          senses: allowed.map((s) => ({ partsOfSpeech: s.pos, meanings: s.glosses })),
        },
      });
    }
  }

  const datasetVersion = await forEachBatch(readEntries(input), (entries) =>
    entries.forEach(match),
  );

  // Keyed by the map, so a word wanted twice is imported once.
  const items: ImportedItem<WordData>[] = [...best].map(([key, { data }]) => ({
    key,
    type: 'word',
    data,
  }));
  return {
    datasetVersion,
    items,
    levels: [...best].map(([key, { level }]) => ({ key, level })),
    entries: [...best].map(([key, { entryId }]) => ({ key, entryId })),
    unmatched: wanted.filter((w) => !best.has(wordKey(w))),
    links: items.flatMap(({ key, data }) =>
      [...new Set(data.written)].map((char) => ({ from: key, to: `ja:kanji:${char}` })),
    ),
  };
}

/** One entry as the dictionary stores it (FR-263). */
export interface DictionaryImport {
  sourceId: string;
  written: string;
  reading: string;
  data: DictionaryData;
  common: boolean;
  crude: boolean;
  characters: string[];
  /** Every form that finds it: spellings, readings, search-only and inflected ones too. */
  forms: string[];
  /** Whole meanings as a learner would type them: "deer", not "deer (esp. the sika deer)". */
  meanings: string[];
}

const CRUDE = new Set(['vulg', 'derog', 'X']);
const DICTIONARY_BATCH = 2000;

/** "to eat (e.g. soup)" is also searched as "to eat" and "eat". */
export function meaningTerms(gloss: string): string[] {
  const bare = gloss
    .replace(/\([^()]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return [gloss, bare, bare.replace(/^to /, '')].filter(Boolean);
}

function toDictionary({ id, kebs, rebs, senses }: Entry): DictionaryImport | null {
  const shown = <T extends { hidden: boolean }>(forms: T[]) => {
    const visible = forms.filter((f) => !f.hidden);
    return visible.length > 0 ? visible : forms;
  };
  const [keb, ...spellings] = shown(kebs);
  const [reb, ...readings] = shown(rebs);
  const kept = senses.filter((s) => s.glosses.length > 0);
  if (!reb || kept.length === 0) return null;
  const crude = (s: (typeof kept)[number]) => s.misc.some((code) => CRUDE.has(code));
  const forms = [...new Set([...kebs, ...rebs].map((f) => f.text))];
  return {
    sourceId: id,
    written: (keb ?? reb).text,
    reading: reb.text,
    data: {
      spellings: spellings.map((f) => f.text),
      readings: readings.map((f) => f.text),
      senses: kept.map((s) => ({
        partsOfSpeech: s.pos,
        meanings: s.glosses,
        ...(crude(s) && { crude: true as const }),
      })),
    },
    common: [...kebs, ...rebs].some((f) => f.pri),
    crude: kept.every(crude),
    characters: [...new Set(kebs.flatMap((k) => k.text.match(/\p{Script=Han}/gu) ?? []))],
    forms,
    // A crude sense is not found by its meaning.
    meanings: [
      ...new Set(kept.filter((s) => !crude(s)).flatMap((s) => s.glosses.flatMap(meaningTerms))),
    ],
  };
}

/**
 * FR-263: streams every JMdict entry with an English meaning to `store`, in batches, so the whole
 * dictionary is never in memory.
 */
export async function parseJmdictDictionary(
  input: AsyncIterable<string>,
  store: (batch: DictionaryImport[]) => Promise<void>,
): Promise<void> {
  let batch: DictionaryImport[] = [];
  await forEachBatch(readEntries(input), async (entries) => {
    batch.push(...entries.map(toDictionary).filter((e) => e !== null));
    if (batch.length < DICTIONARY_BATCH) return;
    await store(batch);
    batch = [];
  });
  if (batch.length > 0) await store(batch);
}
