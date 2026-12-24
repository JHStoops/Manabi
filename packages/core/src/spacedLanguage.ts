import type { Item } from './content';
import type { Exercise } from './exerciseRegistry';
import { CHOICE_TYPE, type ChoicePayload } from './exercises/choice';
import {
  DICTATION_TYPE,
  dictationPayloadSchema,
  type DictationPayload,
} from './exercises/dictation';
import {
  FILL_BLANK_TYPE,
  fillBlankPayloadSchema,
  type FillBlankPayload,
} from './exercises/fill_blank';
import {
  LISTEN_CHOOSE_TYPE,
  type ListenChoosePayload,
  type ListeningAudio,
} from './exercises/listen_choose';
import { MATCH_PAIRS_TYPE, type MatchPairsPayload } from './exercises/match_pairs';
import type { PromptWord } from './exercises/promptWord';
import { REORDER_TYPE, reorderPayloadSchema, type ReorderPayload } from './exercises/reorder';
import {
  TYPED_ANSWER_TYPE,
  typedAnswerPayloadSchema,
  type TypedAnswerPayload,
} from './exercises/typed_answer';
import { WORD_BANK_TYPE, wordBankPayloadSchema, type WordBankPayload } from './exercises/word_bank';
import type {
  AnalyzerToken,
  DetectionPattern,
  ExerciseGenerator,
  GeneratorContext,
  GrammarPointPatterns,
  LanguagePlugin,
  TokenMatcher,
} from './languagePlugin';
import type { Tile } from './sentence';

/**
 * #524: what the plugins of languages written with spaces between words share: exercise
 * generators over words and their sentences, lookups and grammar matching. It holds no rule of any
 * language (FR-240); a plugin passes in how its words are shown (`WordCard`) and prompts read.
 */

/** A copy of `items` in random order (Fisher-Yates). */
export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/**
 * `count` draws, each redrawn up to 10 times while its key was already drawn, so a session does
 * not repeat a question. A pool smaller than `count` still returns, repeating once tries run out.
 */
export function drawWithoutRepeats<T>(
  count: number,
  draw: (i: number) => T,
  key: (t: T) => string,
): T[] {
  const seen = new Set<string>();
  return Array.from({ length: count }, (_, i) => {
    let t = draw(i);
    for (let tries = 0; tries < 10 && seen.has(key(t)); tries++) t = draw(i);
    seen.add(key(t));
    return t;
  });
}

/** DR-09: an item's data with the author's overrides applied, field by field. */
export const effectiveData = (item: Pick<Item, 'data' | 'overrides'>) => ({
  ...item.data,
  ...item.overrides,
});

/** `make` with its result kept for as long as the object it was made from lives. */
export function oncePer<K extends object, T>(make: (key: K) => T): (key: K) => T {
  const made = new WeakMap<K, { value: T }>();
  return (key) => {
    let entry = made.get(key);
    if (!entry) made.set(key, (entry = { value: make(key) }));
    return entry.value;
  };
}

/**
 * NFR-02: `make` with its result kept per item object and section level. A session's generators ask
 * for the card of every item the learner knows once per exercise, and making one validates the
 * item's data. Items are never changed in place, so a result stays right for as long as the object
 * lives; it is dropped with it.
 */
export function perItem<C extends Pick<GeneratorContext, 'sectionLevel'>, T>(
  make: (item: Item, context: C) => T,
): (item: Item, context: C) => T {
  const levelsOf = oncePer((_item: Item) => new Map<string, { value: T }>());
  return (item, context) => {
    const levels = levelsOf(item);
    let entry = levels.get(context.sectionLevel);
    if (!entry) levels.set(context.sectionLevel, (entry = { value: make(item, context) }));
    return entry.value;
  };
}

/** A word as exercises show it. */
export interface WordCard {
  item: Item;
  /** The word as it is taught, said and offered, with an article where the language uses one. */
  term: string;
  /** What is accepted when the word is typed, the answer to show first: la casa, casa. */
  typed: readonly string[];
  /** Also accepted for the word's meaning, but not when it is heard: amiga for amigo. */
  alsoTyped: readonly string[];
  /** The base form, as tiles name it. */
  base: string;
  /** Its main part of speech: distractors of the same one go first. */
  kind: string;
  /** Meanings, the primary one first. */
  glosses: readonly string[];
  /** FR-229 (#303): meanings also accepted when typed; never prompts, options or teaching text. */
  alsoGlosses: readonly string[];
  /** FR-138: the word as a prompt lets the learner look it up. */
  promptWord: PromptWord;
}

export interface SpacedLanguage {
  /** The card of a word item; undefined for another item or invalid data. */
  card(item: Item, context: Pick<GeneratorContext, 'sectionLevel'>): WordCard | undefined;
  /** Two words with the same key sound the same, so audio does not tell them apart. */
  soundKey(term: string): string;
  /** A term as texts write it (Russian: without its stress mark). Absent: as it is. */
  written?(term: string): string;
}

const itemClip = (item: Item) => ({ type: 'item' as const, id: item.id });
const sentenceClip = (id: number) => ({ type: 'sentence' as const, id });

export const HEARD_PROMPT = 'What did you hear?';
export const HEARD_MEANING_PROMPT = 'What does it mean?';
export const DICTATION_PROMPT = 'Type what you hear.';

/** The words of a text without stored tiles: runs of letters and digits, punctuation left out. */
export function splitWords(text: string): Tile[] {
  return (text.match(/[\p{L}\p{M}\p{N}]+(?:['’.,-][\p{L}\p{M}\p{N}]+)*/gu) ?? []).map((word) => ({
    surface: word,
    base: word.toLowerCase(),
    reading: word,
  }));
}

/** SDD section 4: the tiles stored with the text, unchanged; only when none are, `splitWords`. */
export const tokenizeWords: LanguagePlugin['tokenize'] = ({ text, tiles }) =>
  tiles && tiles.length > 0 ? [...tiles] : splitWords(text);

/** A phrase to look up has at most this many words. */
const MAX_PHRASE_TILES = 6;

/** FR-093: the longest known runs of 2 or more tiles, left to right. */
export const findPhrases =
  (lookupKeys: LanguagePlugin['lookupKeys']): LanguagePlugin['phrases'] =>
  (tiles, known) => {
    const found: { start: number; end: number }[] = [];
    for (let start = 0; start < tiles.length;) {
      let end = Math.min(tiles.length, start + MAX_PHRASE_TILES);
      // Every key is asked about, also after one is known (see `LanguagePlugin.phrases`).
      while (end >= start + 2 && !lookupKeys(tiles.slice(start, end)).some(known)) end--;
      if (end >= start + 2) {
        found.push({ start, end });
        start = end;
      } else start++;
    }
    return found;
  };

/** A detection pattern, listed under a word it needs; `at` is where in the pattern that word is. */
interface PatternEntry {
  point: number;
  pattern: DetectionPattern;
  at: number;
}

/**
 * The patterns by a surface or base form that their match must contain; '' lists those that name no
 * word. A sentence then tries only the patterns of its own words: an import matches thousands of
 * patterns against each of several hundred thousand sentences.
 */
const patternsByWord = oncePer((points: readonly GrammarPointPatterns[]) => {
  const byWord = new Map<string, PatternEntry[]>();
  points.forEach(({ detection }, point) => {
    for (const pattern of detection) {
      const named = pattern.findIndex((m) => m.surface !== undefined || m.base !== undefined);
      const at = Math.max(named, 0);
      const word = pattern[named]?.surface ?? pattern[named]?.base ?? '';
      const entries = byWord.get(word);
      if (entries) entries.push({ point, pattern, at });
      else byWord.set(word, [{ point, pattern, at }]);
    }
  });
  return byWord;
});

/**
 * FR-236: keys of the points with a detection pattern that matches a run of consecutive tokens, by
 * the reading the plugin chose for each (`others` do not count). Surfaces are in lower case.
 */
export function matchGrammar(
  tokens: readonly AnalyzerToken[],
  points: readonly GrammarPointPatterns[],
): string[] {
  const surfaces = tokens.map((t) => t.surface.toLowerCase());
  const matches = (i: number, m: TokenMatcher): boolean => {
    const token = tokens[i];
    return (
      token !== undefined &&
      (m.surface === undefined || surfaces[i] === m.surface) &&
      (m.base === undefined || token.baseForm === m.base) &&
      (m.pos === undefined || m.pos.every((tag, n) => token.pos[n] === tag))
    );
  };
  const byWord = patternsByWord(points);
  const found = new Set<number>();
  tokens.forEach((token, i) => {
    for (const word of new Set([surfaces[i]!, token.baseForm ?? '', ''])) {
      for (const { point, pattern, at } of byWord.get(word) ?? []) {
        if (!found.has(point) && pattern.every((m, n) => matches(i - at + n, m))) found.add(point);
      }
    }
  });
  return points.filter((_, point) => found.has(point)).map(({ key }) => key);
}

/** FR-229 (#287): the exercise types whose questions are tied to a sentence. */
export const SENTENCE_TYPES = [WORD_BANK_TYPE, FILL_BLANK_TYPE, REORDER_TYPE] as const;

/** FR-110: the review facets of words and grammar points, each with its exercise types. */
const FACETS: Record<string, Record<string, readonly string[]>> = {
  word: {
    meaning: [CHOICE_TYPE, TYPED_ANSWER_TYPE, FILL_BLANK_TYPE],
    listening: [LISTEN_CHOOSE_TYPE, DICTATION_TYPE],
  },
  grammar: { usage: [FILL_BLANK_TYPE, REORDER_TYPE] },
};
export const wordReviewFacets: LanguagePlugin['reviewFacets'] = (itemType) =>
  Object.hasOwn(FACETS, itemType) ? FACETS[itemType]! : {};

/** FR-229 (#303): only a meaning typed in the base language takes also-accepted answers. */
export const alsoAcceptedMeaning: NonNullable<LanguagePlugin['alsoAcceptedFacet']> = (
  exercise,
  itemType,
) =>
  itemType === 'word' &&
  exercise.type === TYPED_ANSWER_TYPE &&
  (exercise.payload as TypedAnswerPayload).answerLanguage === 'base'
    ? 'meaning'
    : null;

/** The tiles of a sentence that `pick` accepts, each with the text before and after it. */
function blanks(sentence: { text: string }, tiles: readonly Tile[], pick: (tile: Tile) => boolean) {
  const found: { tile: Tile; before: string; after: string }[] = [];
  let at = 0;
  for (const tile of tiles) {
    const start = sentence.text.indexOf(tile.surface, at);
    if (start < 0) break;
    at = start + tile.surface.length;
    if (pick(tile))
      found.push({ tile, before: sentence.text.slice(0, start), after: sentence.text.slice(at) });
  }
  return found;
}

/** The exercise generators and the clips of their answers, for a language's `card`. */
export function wordExercises({
  card: makeCard,
  soundKey,
  written = (term) => term,
}: SpacedLanguage): {
  generators: Record<string, ExerciseGenerator>;
  answerClip: NonNullable<LanguagePlugin['answerClip']>;
} {
  const card = perItem(makeCard);
  /** How the card's base form and term sound. */
  const sounds = oncePer((c: WordCard) => ({ base: soundKey(c.base), term: soundKey(c.term) }));

  /**
   * `count` taught words of the target's level whose terms differ and whose meanings do not
   * overlap; the same part of speech first. Undefined when there are not enough.
   */
  function distractors(
    target: WordCard,
    context: GeneratorContext,
    count: number,
    fits: (c: WordCard) => boolean = () => true,
  ): WordCard[] | undefined {
    const { item } = target;
    const pool = shuffle(context.taughtItems)
      .flatMap((other) =>
        other.id !== item.id && other.type === item.type && other.levelCode === item.levelCode
          ? (card(other, context) ?? [])
          : [],
      )
      .filter(fits)
      .sort((a, b) => +(b.kind === target.kind) - +(a.kind === target.kind));
    const picked: WordCard[] = [];
    for (const c of pool) {
      if (picked.length === count) break;
      const clash = [target, ...picked].some(
        (p) => p.term === c.term || p.glosses.some((g) => c.glosses.includes(g)),
      );
      if (!clash) picked.push(c);
    }
    return picked.length === count ? picked : undefined;
  }

  /** The context's sentences that use the word, or that the grammar point was found in. */
  const sentencesOf = (item: Item, sentences: GeneratorContext['sentences']) =>
    shuffle(
      sentences.filter((s) =>
        item.type === 'grammar'
          ? s.grammar.includes(item.key)
          : s.tokens.some((t) => t.itemId === item.id),
      ),
    ).map((sentence) => ({
      sentence,
      tiles: tokenizeWords({ text: sentence.text, tiles: sentence.tokens }),
    }));

  const gloss = (c: WordCard) => c.glosses[0]!;
  const termPrompt = (c: WordCard) => `What does ${c.term} mean?`;
  const glossPrompt = (c: WordCard) => `Which word means “${gloss(c)}”?`;
  const termTile = (c: WordCard, surface: string): Tile => ({
    surface,
    base: c.base,
    reading: surface,
    itemId: c.item.id,
  });
  const typedTerm = (c: WordCard, texts: readonly string[]) =>
    texts.map((text) => ({ text, tiles: [termTile(c, text)] }));
  /** The other taught words that `fits` accepts, as cards. */
  const others = (target: WordCard, context: GeneratorContext, fits: (c: WordCard) => boolean) =>
    context.taughtItems
      .flatMap((i) => (i.id === target.item.id ? [] : (card(i, context) ?? [])))
      .filter(fits);
  /** One entry per text: two words may be written the same. */
  const distinct = <T extends { text: string }>(accept: T[]) =>
    accept.filter((a, i) => accept.findIndex((b) => b.text === a.text) === i);

  /** EX-01: the word's meaning from its term, or its term from its meaning. */
  const choice: ExerciseGenerator = (item, context) => {
    const target = card(item, context);
    const others = target && distractors(target, context, 3);
    if (!target || !others) return [];
    const options = shuffle([target, ...others]);
    const fromTerm = Math.random() < 0.5;
    const payload: ChoicePayload = {
      prompt: fromTerm ? termPrompt(target) : glossPrompt(target),
      options: options.map((c) => ({ text: fromTerm ? gloss(c) : c.term, itemId: c.item.id })),
      correct: options.indexOf(target),
      ...(fromTerm && { promptWord: target.promptWord }),
    };
    return [{ type: CHOICE_TYPE, payload }];
  };

  /** EX-02: the word and 4 others, each term paired with its meaning. */
  const matchPairs: ExerciseGenerator = (item, context) => {
    const target = card(item, context);
    const others = target && distractors(target, context, 4);
    if (!target || !others) return [];
    const payload: MatchPairsPayload = {
      pairs: shuffle([target, ...others]).map((c) => ({
        term: c.term,
        match: gloss(c),
        itemId: c.item.id,
      })),
    };
    return [{ type: MATCH_PAIRS_TYPE, payload }];
  };

  /** EX-03: a sentence built from its tiles, plus up to 2 other taught words as tiles. */
  const wordBank: ExerciseGenerator = (item, context) => {
    const [found] = sentencesOf(item, context.sentences);
    if (!found) return [];
    const { sentence, tiles } = found;
    const inSentence = new Set(tiles.flatMap((t) => [t.surface.toLowerCase(), t.base]));
    const extra = shuffle(context.taughtItems)
      .flatMap((other) => card(other, context) ?? [])
      .filter((c) => !inSentence.has(c.base));
    const payload: WordBankPayload = {
      prompt: sentence.translation,
      answer: { text: sentence.text, tiles },
      distractors: extra.slice(0, 2).map((c) => termTile(c, c.base)),
      acceptedOrders: [tiles.map((_, i) => i)],
    };
    return [{ type: WORD_BANK_TYPE, payload, answerClip: sentenceClip(sentence.id) }];
  };

  /** EX-05 (FR-057): a sentence of the word with the word's tile blanked, typed in. */
  const fillBlank: ExerciseGenerator = (item, context) => {
    const c = card(item, context);
    if (!c) return [];
    return sentencesOf(item, context.sentences)
      .flatMap(({ sentence, tiles }): Exercise[] => {
        const blank = blanks(sentence, tiles, (t) => t.itemId === item.id)[0];
        if (!blank) return [];
        const { tile, before, after } = blank;
        // Another form of the word is asked for with the word itself: “She speaks” (hablar).
        const same = tile.surface.toLowerCase() === c.base;
        const payload: FillBlankPayload = {
          prompt: same ? sentence.translation : `${sentence.translation} (${c.base})`,
          before,
          after,
          accept: [{ text: tile.surface, tiles: [tile] }],
          sentenceId: sentence.id,
          itemId: item.id,
        };
        // A term with an article, or another form, is not what the word's clip says.
        const said = same && written(c.term) === c.base;
        return [{ type: FILL_BLANK_TYPE, payload, ...(said && { answerClip: itemClip(item) }) }];
      })
      .slice(0, 1);
  };

  /** EX-06 (FR-057): a sentence, its tiles to put in order. */
  const reorder: ExerciseGenerator = (item, { sentences }) =>
    sentencesOf(item, sentences)
      // At least two different tiles, or every order would be right.
      .filter(({ tiles }) => new Set(tiles.map((t) => t.surface)).size > 1)
      .slice(0, 1)
      .map(({ sentence, tiles }) => {
        const payload: ReorderPayload = {
          prompt: sentence.translation,
          answer: { text: sentence.text, tiles },
          acceptedOrders: [tiles.map((_, i) => i)],
        };
        return { type: REORDER_TYPE, payload, answerClip: sentenceClip(sentence.id) };
      });

  /** EX-04: type the meaning of a term, or the term for a meaning. */
  const typedAnswer: ExerciseGenerator = (item, context) => {
    const target = card(item, context);
    if (!target) return [];
    if (Math.random() < 0.5) {
      const payload: TypedAnswerPayload = {
        prompt: glossPrompt(target),
        answerLanguage: 'target',
        // Another taught word with that meaning is right too: ser and estar are both “to be”.
        accept: distinct(
          [target, ...others(target, context, (c) => c.glosses.includes(gloss(target)))].flatMap(
            (c) => typedTerm(c, [...c.typed, ...c.alsoTyped]),
          ),
        ),
      };
      return [{ type: TYPED_ANSWER_TYPE, payload, answerClip: itemClip(item) }];
    }
    const payload: TypedAnswerPayload = {
      prompt: termPrompt(target),
      answerLanguage: 'base',
      accept: [
        ...target.glosses.map((text) => ({ text, tiles: [] })),
        ...target.alsoGlosses.map((text) => ({ text, tiles: [], source: 'also' as const })),
      ],
      itemId: item.id,
      promptWord: target.promptWord,
    };
    return [{ type: TYPED_ANSWER_TYPE, payload }];
  };

  /** FR-045: the word heard on its own, or a sentence of it. */
  const wordAudio = (c: WordCard): ListeningAudio => ({
    text: c.term,
    reading: c.promptWord.spoken,
    itemId: c.item.id,
  });
  const sentenceAudio = (item: Item, { id, text }: { id: number; text: string }) => ({
    text,
    reading: text,
    itemId: item.id,
    sentenceId: id,
  });

  /**
   * EX-07 (FR-045): hear a sentence and pick its translation among those of 3 others; or hear the
   * word and pick it, or its meaning, among 3 taught words that do not sound the same.
   */
  const listenChoose: ExerciseGenerator = (item, context) => {
    const target = card(item, context);
    if (!target) return [];
    const heard = sentencesOf(item, context.sentences)[0]?.sentence;
    const translations = shuffle([...new Set(context.sentences.map((s) => s.translation))])
      .filter((t) => t !== heard?.translation)
      .slice(0, 3);
    if (heard && translations.length === 3 && Math.random() < 0.5) {
      const options = shuffle([heard.translation, ...translations]);
      const payload: ListenChoosePayload = {
        prompt: HEARD_MEANING_PROMPT,
        audio: sentenceAudio(item, heard),
        options: options.map((text) => ({ text })),
        correct: options.indexOf(heard.translation),
      };
      return [{ type: LISTEN_CHOOSE_TYPE, payload }];
    }
    const sound = sounds(target).base;
    const others = distractors(target, context, 3, (c) => sounds(c).base !== sound);
    if (!others) return [];
    const options = shuffle([target, ...others]);
    const said = Math.random() < 0.5;
    const payload: ListenChoosePayload = {
      prompt: said ? HEARD_PROMPT : HEARD_MEANING_PROMPT,
      audio: wordAudio(target),
      options: options.map((c) => ({ text: said ? c.term : gloss(c), itemId: c.item.id })),
      correct: options.indexOf(target),
    };
    return [{ type: LISTEN_CHOOSE_TYPE, payload }];
  };

  /** EX-08 (FR-045): hear the word, or a sentence of it, and type it. */
  const dictation: ExerciseGenerator = (item, context) => {
    const target = card(item, context);
    if (!target) return [];
    const heard = sentencesOf(item, context.sentences)[0];
    const whole = heard && Math.random() < 0.5 ? heard : undefined;
    const payload: DictationPayload = {
      prompt: DICTATION_PROMPT,
      audio: whole ? sentenceAudio(item, whole.sentence) : wordAudio(target),
      accept: whole
        ? [{ text: whole.sentence.text, tiles: whole.tiles }]
        : // Heard alone, a word that sounds the same is as right: la casa, la caza.
          distinct(
            [
              target,
              ...others(target, context, (c) => sounds(c).term === sounds(target).term),
            ].flatMap((c) => typedTerm(c, c.typed)),
          ),
    };
    const answerClip = whole ? sentenceClip(whole.sentence.id) : itemClip(item);
    return [{ type: DICTATION_TYPE, payload, answerClip }];
  };

  /** FR-130 (#322): the clip for an answer no generator made, by the generators' own rules. */
  const answerClip: NonNullable<LanguagePlugin['answerClip']> = ({ type, payload }, context) => {
    const cardFor = (id: number | null | undefined) => {
      const item = context.taughtItems.find((i) => i.id === id);
      return item && card(item, context);
    };
    switch (type) {
      case WORD_BANK_TYPE:
      case REORDER_TYPE: {
        const schema = type === WORD_BANK_TYPE ? wordBankPayloadSchema : reorderPayloadSchema;
        const text = schema.safeParse(payload).data?.answer.text;
        const sentence = context.sentences.find((s) => s.text === text);
        return sentence && sentenceClip(sentence.id);
      }
      case TYPED_ANSWER_TYPE: {
        const data = typedAnswerPayloadSchema.safeParse(payload).data;
        const first = data?.accept[0];
        const c = cardFor(first?.tiles.length === 1 ? first.tiles[0]!.itemId : undefined);
        return data?.answerLanguage === 'target' && c?.typed[0] === first?.text
          ? c && itemClip(c.item)
          : undefined;
      }
      case FILL_BLANK_TYPE: {
        const data = fillBlankPayloadSchema.safeParse(payload).data;
        const c = cardFor(data?.itemId);
        return c && written(c.term) === data?.accept[0]?.text ? itemClip(c.item) : undefined;
      }
      case DICTATION_TYPE: {
        const audio = dictationPayloadSchema.safeParse(payload).data?.audio;
        return audio?.sentenceId
          ? sentenceClip(audio.sentenceId)
          : audio?.itemId
            ? { type: 'item', id: audio.itemId }
            : undefined;
      }
      default:
        return undefined;
    }
  };

  return {
    generators: {
      [CHOICE_TYPE]: choice,
      [MATCH_PAIRS_TYPE]: matchPairs,
      [WORD_BANK_TYPE]: wordBank,
      [FILL_BLANK_TYPE]: fillBlank,
      [REORDER_TYPE]: reorder,
      [TYPED_ANSWER_TYPE]: typedAnswer,
      [LISTEN_CHOOSE_TYPE]: listenChoose,
      [DICTATION_TYPE]: dictation,
    },
    answerClip,
  };
}
