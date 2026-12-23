import { CHOICE_TYPE, z } from '@manabi/core';
import type { ChoicePayload, ExerciseGenerator, Item, LanguagePlugin, Tile } from '@manabi/core';

// shortcut: a stub that proves a second language needs only this package, its registry entry
// and a content pack (FR-242, issue #82). Words only, one exercise type, no grammar or sentence
// rules; grow it into a real Spanish plugin when a Spanish course is wanted.

const wordDataSchema = z.object({ word: z.string().min(1), meaning: z.string().min(1) }).strict();
type WordData = z.infer<typeof wordDataSchema>;

/** The item's word and meaning with its overrides applied; undefined for invalid data. */
function wordOf(item: Pick<Item, 'data' | 'overrides'>): WordData | undefined {
  const parsed = wordDataSchema.safeParse({ ...item.data, ...item.overrides });
  return parsed.success ? parsed.data : undefined;
}

const normalizeAnswer = (text: string) => text.trim().toLowerCase();

/**
 * EX-01 both ways: the meaning of the word, then the word for the meaning, among the first 3
 * other taught words with a different word and meaning. Options are sorted by text, so the session is the same every time.
 */
const choice: ExerciseGenerator = (item, { taughtItems }) => {
  const target = wordOf(item);
  if (!target) return [];
  const options = [{ id: item.id, ...target }];
  for (const other of taughtItems) {
    const word = wordOf(other);
    // Option texts must differ both ways (EX-01), so a word sharing a word or meaning is skipped.
    if (
      word &&
      options.length < 4 &&
      options.every((o) => o.word !== word.word && o.meaning !== word.meaning)
    )
      options.push({ id: other.id, ...word });
  }
  if (options.length < 4) return [];
  return (['meaning', 'word'] as const).map((asked) => {
    const shown = asked === 'meaning' ? 'word' : 'meaning';
    const sorted = [...options].sort((a, b) => a[asked].localeCompare(b[asked]));
    const payload: ChoicePayload = {
      prompt: target[shown],
      options: sorted.map((o) => ({ text: o[asked], itemId: o.id })),
      correct: sorted.findIndex((o) => o.id === item.id),
    };
    return { type: CHOICE_TYPE, payload };
  });
};

const surfaces = (tiles: readonly Tile[]) => tiles.map((t) => t.surface).join(' ');

/** FR-240, FR-241: a Latin-script language with no character study, drawing or annotations. */
export const spanish: LanguagePlugin = {
  code: 'es',
  name: 'Spanish',
  // The civil flag, without the coat of arms.
  flag: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600"><path fill="#aa151b" d="M0 0h900v600H0z"/><path fill="#f1bf00" d="M0 150h900v300H0z"/></svg>',
  scripts: [{ id: 'latin', readingsAbove: false }],
  features: {
    characterStudy: false,
    strokeDrawing: false,
    readingAnnotations: false,
    inputConversion: false,
  },
  itemSchemas: { word: wordDataSchema },
  achievementItemTypes: { characters: [], words: ['word'], grammar: [] },
  normalizeAnswer,
  checkAnswer: (given, accept) =>
    accept.some((a) => normalizeAnswer(a.text) === normalizeAnswer(given))
      ? { result: 'correct' }
      : { result: 'wrong' },
  convertInput: (text) => text,
  tokenize: ({ text, tiles }) =>
    tiles?.length
      ? [...tiles]
      : text
          .split(/\s+/)
          .filter(Boolean)
          .map((w) => ({ surface: w, base: w, reading: w })),
  lookupKeys: () => [],
  phrases: () => [],
  annotate: () => [],
  teachingCard: (item) => {
    const word = wordOf(item);
    return {
      term: word?.word ?? item.key,
      reading: null,
      meaning: word?.meaning ?? null,
      spoken: word?.word ?? item.key,
    };
  },
  generators: { [CHOICE_TYPE]: choice },
  reviewFacets: (itemType): Record<string, string[]> =>
    itemType === 'word' ? { meaning: [CHOICE_TYPE] } : {},
  libraryFields: (item) => {
    const word = item.type === 'word' ? wordDataSchema.safeParse(item.data) : undefined;
    return {
      terms: word?.success ? [word.data.word, word.data.meaning].map(normalizeAnswer) : [],
      strokeCount: null,
      radical: null,
    };
  },
  searchKey: normalizeAnswer,
  ttsVoice: {
    provider: 'kokoro',
    voice: 'ef_dora',
    providerLanguage: 'e',
    locale: 'es-ES',
    input: 'written',
  },
  readingOf: surfaces,
  itemReading: (item) => (item.type === 'word' ? (wordOf(item)?.word ?? null) : null),
  voicedItemTypes: ['word'],
  // A phrase such as "a través de" is one word item; keys have no spaces (DR-02).
  wordKey: ({ written }) => `es:word:${written.replace(/ /g, '_')}`,
  analyzer: null,
  segment: (tokens) =>
    tokens.map((t) => ({ surface: t.surface, base: t.surface, reading: t.surface, counted: true })),
  detectGrammar: () => [],
};

export default spanish;
