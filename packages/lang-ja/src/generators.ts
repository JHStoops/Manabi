import type {
  ChoicePayload,
  ConjugatePayload,
  DictationPayload,
  DrawMemoryPayload,
  Exercise,
  FillBlankPayload,
  ExerciseGenerator,
  GeneratorContext,
  Item,
  ListenChoosePayload,
  ListeningAudio,
  MatchPairsPayload,
  PromptWord,
  ReadingInContextPayload,
  ReorderPayload,
  StrokeTracePayload,
  Tile,
  TypedAnswerPayload,
  WordBankPayload,
} from '@manabi/core';
import {
  CHOICE_TYPE,
  CONJUGATE_TYPE,
  DICTATION_TYPE,
  DRAW_MEMORY_TYPE,
  FILL_BLANK_TYPE,
  LISTEN_CHOOSE_TYPE,
  MATCH_PAIRS_TYPE,
  oncePer,
  perItem,
  READING_IN_CONTEXT_TYPE,
  REORDER_TYPE,
  STROKE_TRACE_TYPE,
  TYPED_ANSWER_TYPE,
  WORD_BANK_TYPE,
} from '@manabi/core';
import { toHiragana } from './answer';
import { conjugate, FORM_LABELS, formsFor } from './conjugate';
import type { KanjiData, WordData } from './itemSchemas';
import { grammarDataSchema, kanaDataSchema, kanjiDataSchema, wordDataSchema } from './itemSchemas';
import { itemReading, teachingCard } from './teachingCard';
import { readingOf, tokenize } from './tokenize';

// FR-049: exercises generated from kana, word and kanji items for kana, vocabulary and kanji
// lessons (Product Spec sections 4 and 5, exercise catalog). FR-048: the session builder passes
// only taught items.

/** FR-141: the kana section is the section at this level; romaji is shown only there. */
export const KANA_SECTION_LEVEL = 'kana';

// Look-alike kana, one group per string; kana differing only by voicing marks (か, が) look alike too.
const LOOK_ALIKES =
  'ぬめ われね るろ はほ きさち いり こに あお まも うつ ソン シツ クケタ ノメ ウワフ コユ チテ スヌ アマ ルレ エニ セサ'.split(
    ' ',
  );
const looksAlike = (a: string, b: string) =>
  a.normalize('NFD')[0] === b.normalize('NFD')[0] ||
  LOOK_ALIKES.some((group) => group.includes(a) && group.includes(b));

/** A copy of `items` in random order (Fisher-Yates). */
export function shuffled<T>(items: readonly T[]): T[] {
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
export function drawDistinct<T>(count: number, draw: (i: number) => T, key: (t: T) => string): T[] {
  const seen = new Set<string>();
  return Array.from({ length: count }, (_, i) => {
    let t = draw(i);
    for (let tries = 0; tries < 10 && seen.has(key(t)); tries++) t = draw(i);
    seen.add(key(t));
    return t;
  });
}

/** What makes an exercise "the same question": prompt and right option, not shuffled distractors. */
export const questionKey = (e: Exercise): string => {
  const p = e.payload as { prompt?: string; options?: { text: string }[]; correct?: number };
  return p.options === undefined
    ? JSON.stringify(e.payload)
    : `${e.type}|${p.prompt}|${p.options?.[p.correct ?? -1]?.text ?? ''}`;
};

/** DR-09: an item's data with the author's overrides applied, field by field. */
export const effective = (item: Pick<Item, 'data' | 'overrides'>) => ({
  ...item.data,
  ...item.overrides,
});

/** FR-130 (#276): an answer said by the item's clip, which speaks a word's reading. */
export const itemClip = (item: Item) => ({ type: 'item' as const, id: item.id });
export const sentenceClip = (id: number) => ({ type: 'sentence' as const, id });

/** Kana only (or empty). */
export const KANA_ONLY = /^[ぁ-ゟ゠-ヿ]*$/u;

/** A kanji's readings in hiragana, without okurigana and prefix or suffix marks, distinct. */
export const readingsOf = (kanji: KanjiData) => [
  ...new Set(
    [...kanji.onReadings, ...kanji.kunReadings].map((r) =>
      toHiragana(r.split('.')[0]!.replace(/-/g, '')),
    ),
  ),
];

// Parsing is most of a session's work when every generator reads every learned item (NFR-02).
const wordData = oncePer((item: Item) => wordDataSchema.safeParse(effective(item)).data);
const kanjiData = oncePer((item: Item) => kanjiDataSchema.safeParse(effective(item)).data);

/** An item as exercises show it: its term (か, 水) and gloss (ka, water), with prompts for both. */
export interface Card {
  item: Item;
  /** A kanji's data, for ranking look-alike distractors. */
  kanji?: KanjiData;
  term: string;
  reading: string;
  gloss: string;
  /** Every accepted typed gloss. */
  glosses: string[];
  /** FR-229 (#303): glosses also accepted when typed; never prompts, options or teaching text. */
  alsoGlosses: string[];
  /** Asks for the gloss of the term. */
  termPrompt: string;
  /** FR-138: the term as `termPrompt` lets the learner look it up; a kana's reading is its answer. */
  promptWord?: PromptWord;
  /** Asks for the term with this gloss. */
  glossPrompt: string;
}

/** FR-138 (#453): a word or kanji in a prompt that asks its meaning, as its teaching card shows it. */
function promptWord(item: Item, { sectionLevel }: GeneratorContext): PromptWord {
  const { term, reading, meaning, spoken } = teachingCard(item, sectionLevel);
  return {
    text: term,
    reading,
    meaning,
    spoken,
    ...(itemReading(item) !== null && { itemId: item.id }),
  };
}

export const card: (item: Item, context: GeneratorContext) => Card | undefined = perItem(makeCard);

// shortcut: prompts are English, the only base language so far; upgrade when a course from
// another base language ships.
function makeCard(item: Item, context: GeneratorContext): Card | undefined {
  if (item.type === 'kana') {
    const kana = kanaDataSchema.safeParse(effective(item)).data;
    // A kana's gloss is its romaji, so kana exercises exist only in the kana section (FR-141).
    if (!kana || context.sectionLevel !== KANA_SECTION_LEVEL) return undefined;
    const { character, romaji: sound } = kana;
    return {
      item,
      term: character,
      reading: character,
      gloss: sound,
      glosses: [sound],
      // A kana's gloss is its sound: its reading facet.
      alsoGlosses: kana.alsoAccepted?.reading ?? [],
      termPrompt: `What sound is ${character}?`,
      glossPrompt: `Which kana is “${sound}”?`,
    };
  }
  if (item.type === 'word') {
    const word = wordData(item);
    if (!word) return undefined;
    const glosses = word.senses.flatMap((sense) => sense.meanings);
    return {
      item,
      term: word.written,
      reading: word.reading,
      gloss: glosses[0]!,
      glosses,
      alsoGlosses: word.alsoAccepted?.meaning ?? [],
      termPrompt: `What does ${word.written} mean?`,
      promptWord: promptWord(item, context),
      glossPrompt: `Which word means “${glosses[0]!}”?`,
    };
  }
  if (item.type === 'kanji') {
    const kanji = kanjiData(item);
    if (!kanji) return undefined;
    const { character, meanings } = kanji;
    return {
      item,
      kanji,
      term: character,
      reading: readingsOf(kanji)[0] ?? character,
      gloss: meanings[0]!,
      glosses: meanings,
      alsoGlosses: kanji.alsoAccepted?.meaning ?? [],
      termPrompt: `What does the kanji ${character} mean?`,
      promptWord: promptWord(item, context),
      glossPrompt: `Which kanji means “${meanings[0]!}”?`,
    };
  }
  return undefined;
}

/**
 * How much two kanji look alike: shared components count most, then a close stroke count
 * (Product Spec section 5: distractors prefer look-alike kanji of the same level).
 */
function kanjiLikeness(a: KanjiData, b: KanjiData): number {
  const shared = a.components.filter((c) => b.components.includes(c)).length;
  return 2 * shared + Number(Math.abs(a.strokeCount - b.strokeCount) <= 2);
}

/**
 * `count` taught items of the target's type and level (any level in the kana section) whose terms
 * differ and whose glosses do not overlap the target's or each other's; for kana, look-alikes
 * first, then the target's script (so the script does not give the answer away); for kanji,
 * look-alikes first. Undefined when there are not enough.
 */
function distractors(target: Card, context: GeneratorContext, count: number): Card[] | undefined {
  const { item } = target;
  // Kana-section words keep their level-list levels (kana, N5, N4), so there any level will do.
  const anyLevel = context.sectionLevel === KANA_SECTION_LEVEL;
  const katakana = (term: string) => /[ァ-ヶ]/.test(term);
  const rank = (c: Card) =>
    item.type === 'kana'
      ? 2 * Number(looksAlike(target.term, c.term)) +
        Number(katakana(c.term) === katakana(target.term))
      : target.kanji && c.kanji
        ? kanjiLikeness(target.kanji, c.kanji)
        : 0;
  const pool = shuffled(
    context.taughtItems.flatMap((other) => {
      const c =
        other.id !== item.id &&
        other.type === item.type &&
        (anyLevel || other.levelCode === item.levelCode)
          ? card(other, context)
          : undefined;
      return c ? [c] : [];
    }),
  ).sort((a, b) => rank(b) - rank(a));
  const picked: Card[] = [];
  for (const c of pool) {
    if (picked.length === count) break;
    const clash = [target, ...picked].some(
      (p) => p.term === c.term || p.glosses.some((g) => c.glosses.includes(g)),
    );
    if (!clash) picked.push(c);
  }
  return picked.length === count ? picked : undefined;
}

/** EX-01: the item's gloss from its term, or its term from its gloss, among 3 distractors. */
const choice: ExerciseGenerator = (item, context) => {
  if (item.type === 'grammar') return particleChoices(item, context);
  const target = card(item, context);
  const others = target && distractors(target, context, 3);
  if (!target || !others) return [];
  const options = shuffled([target, ...others]);
  const fromTerm = Math.random() < 0.5;
  const payload: ChoicePayload = {
    prompt: fromTerm ? target.termPrompt : target.glossPrompt,
    options: options.map((c) => ({ text: fromTerm ? c.gloss : c.term, itemId: c.item.id })),
    correct: options.indexOf(target),
    ...(fromTerm && target.promptWord && { promptWord: target.promptWord }),
  };
  return [{ type: CHOICE_TYPE, payload }];
};

/**
 * FR-091 (#291): EX-01 for each of a particle grammar point's choice blanks (`particleBlanks`):
 * its particle among the point's other particles, then its distractors, 4 in all; none with fewer
 * than 4.
 */
function particleChoices(item: Item, { sentences }: GeneratorContext): Exercise[] {
  return particleBlanks(item, sentences, 0).flatMap(
    ({ sentence, tile, before, after, particles }) => {
      const others = [...new Set([...particles.blank, ...shuffled(particles.distractors)])]
        .filter((p) => p !== tile.surface)
        .slice(0, 3);
      if (others.length < 3) return [];
      const options = shuffled([tile.surface, ...others]);
      const payload: ChoicePayload = {
        prompt: `${before}＿＿${after} (${sentence.translation})`,
        options: options.map((text) => ({ text })),
        correct: options.indexOf(tile.surface),
      };
      return [{ type: CHOICE_TYPE, payload }];
    },
  );
}

/** EX-02: the item and 4 distractors, each term paired with its gloss. */
const matchPairs: ExerciseGenerator = (item, context) => {
  const target = card(item, context);
  const others = target && distractors(target, context, 4);
  if (!target || !others) return [];
  const payload: MatchPairsPayload = {
    pairs: shuffled([target, ...others]).map((c) => ({
      term: c.term,
      match: c.gloss,
      itemId: c.item.id,
    })),
  };
  return [{ type: MATCH_PAIRS_TYPE, payload }];
};

/** EX-03: a word's sentence built from its tiles, plus up to 2 other taught words as tiles. */
const wordBank: ExerciseGenerator = (item, { sentences, taughtItems }) => {
  // FR-257: a grammar point's sentences are those it was detected in.
  const uses = (s: (typeof sentences)[number]) =>
    item.type === 'grammar'
      ? s.grammar.includes(item.key)
      : item.type === 'word' && s.tokens.some((t) => t.itemId === item.id);
  const sentence = shuffled(sentences.filter(uses))[0];
  if (!sentence) return [];
  const tiles = tokenize({ text: sentence.text, tiles: sentence.tokens });
  const extra = shuffled(taughtItems).flatMap((other): Tile[] => {
    const word = other.type === 'word' ? wordData(other) : undefined;
    return word && !tiles.some((t) => t.surface === word.written)
      ? [{ surface: word.written, base: word.written, reading: word.reading, itemId: other.id }]
      : [];
  });
  const payload: WordBankPayload = {
    prompt: sentence.translation,
    answer: { text: sentence.text, tiles },
    distractors: extra.slice(0, 2),
    acceptedOrders: [tiles.map((_, i) => i)],
  };
  return [{ type: WORD_BANK_TYPE, payload, answerClip: sentenceClip(sentence.id) }];
};

/** The context's sentences that use the word, each with its tiles (DR-12). */
export const wordSentences = (item: Item, sentences: GeneratorContext['sentences']) =>
  item.type !== 'word'
    ? []
    : sentences
        .filter((s) => s.tokens.some((t) => t.itemId === item.id))
        .map((s) => ({ sentence: s, tiles: tokenize({ text: s.text, tiles: s.tokens }) }));

/**
 * The tiles of a sentence that `pick` accepts, each with the text before and after it.
 * Punctuation is not a tile, so each tile is found in the text, tile by tile; a tile not found
 * ends the walk.
 */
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

/**
 * FR-091 (#291): the blanks of a particle grammar point, in random order: a tile with no item
 * that is one of its `particles.blank`, in a sentence tagged with the point and not flagged
 * ambiguous for it. None for a point without `particles`. The blanks alternate, in sentence
 * order, between choice (`half` 0) and fill the blank (`half` 1), so a lesson never asks one
 * blank twice.
 */
function particleBlanks(item: Item, sentences: GeneratorContext['sentences'], half: 0 | 1) {
  const particles =
    item.type === 'grammar'
      ? grammarDataSchema.safeParse(effective(item)).data?.particles
      : undefined;
  if (!particles) return [];
  return shuffled(
    sentences
      .filter((s) => s.grammar.includes(item.key) && !particles.ambiguous.includes(s.text))
      .flatMap((sentence) =>
        blanks(
          sentence,
          tokenize({ text: sentence.text, tiles: sentence.tokens }),
          (t) => t.itemId == null && particles.blank.includes(t.surface),
        ).map((blank) => ({ sentence, ...blank })),
      )
      .filter((_, i) => i % 2 === half),
  ).map((blank) => ({ ...blank, particles }));
}

/**
 * EX-05 (FR-057): a sentence of the word with the word's tile blanked, typed in. FR-091 (#291):
 * for a particle grammar point, each of its fill the blank blanks (`particleBlanks`).
 */
const fillBlank: ExerciseGenerator = (item, { sentences }) => {
  if (item.type === 'grammar') {
    return particleBlanks(item, sentences, 1).map(({ sentence, tile, before, after }) => {
      const payload: FillBlankPayload = {
        prompt: sentence.translation,
        before,
        after,
        accept: [{ text: tile.surface, tiles: [tile] }],
        sentenceId: sentence.id,
        itemId: item.id,
      };
      return { type: FILL_BLANK_TYPE, payload };
    });
  }
  return shuffled(wordSentences(item, sentences))
    .flatMap(({ sentence, tiles }) => {
      const blank = blanks(sentence, tiles, (t) => t.itemId === item.id)[0];
      if (!blank) return [];
      const { tile, before, after } = blank;
      const payload: FillBlankPayload = {
        prompt: sentence.translation,
        before,
        after,
        accept: [{ text: tile.surface, tiles: [tile] }],
        sentenceId: sentence.id,
        itemId: item.id,
      };
      // A blank in another form (a conjugation) is not what the word's clip says.
      const said = tile.reading === wordOf(item)?.reading;
      return [{ type: FILL_BLANK_TYPE, payload, ...(said && { answerClip: itemClip(item) }) }];
    })
    .slice(0, 1);
};

/** EX-06 (FR-057): a sentence of the word, its tiles to put in order. */
const reorder: ExerciseGenerator = (item, { sentences }) =>
  shuffled(wordSentences(item, sentences))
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

/**
 * Taught words that use `kanji`, each with the kanji's reading in it (where it can be told), in
 * random order.
 */
export function kanjiUses(kanji: KanjiData, taughtItems: readonly Item[]) {
  return shuffled(taughtItems).flatMap((other) => {
    const word = other.type === 'word' ? wordData(other) : undefined;
    const reading = word && readingInWord(kanji, word.written, word.reading);
    return word && reading ? [{ item: other, written: word.written, reading }] : [];
  });
}

/** Hiragana as katakana (the reverse of `toHiragana`). */
const toKatakana = (text: string) =>
  text.replace(/[ぁ-ゖ]/gu, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

/** EX-04 for a kanji's `reading` facet: type how the kanji is read in a taught word that uses it. */
function typedKanjiReading(item: Item, kanji: KanjiData, context: GeneratorContext) {
  const use = kanjiUses(kanji, context.taughtItems)[0];
  if (!use) return [];
  const payload: TypedAnswerPayload = {
    prompt: `Type the reading of ${kanji.character} in ${use.written}.`,
    answerLanguage: 'target',
    // Teaching cards show on readings in katakana, as KANJIDIC writes them; both scripts count.
    accept: [use.reading, toKatakana(use.reading)].map((text) => ({
      text,
      tiles: [{ surface: text, base: text, reading: use.reading, itemId: item.id }],
    })),
  };
  return [{ type: TYPED_ANSWER_TYPE, payload }];
}

/**
 * EX-04 for a word's `reading` facet (#225, Product Spec section 7): type how a word written with
 * kanji is read, in kana. The tiles are the kana reading, so typing the shown kanji is not
 * accepted; a katakana reading also accepts hiragana. A word written only in kana has no reading
 * facet (`reviewFacets`), so it gets no exercise.
 */
function typedWordReading(item: Item, word: WordData): Exercise[] {
  if (KANA_ONLY.test(word.written)) return [];
  const payload: TypedAnswerPayload = {
    prompt: `How do you read ${word.written}?`,
    answerLanguage: 'target',
    accept: [
      ...[...new Set([word.reading, toHiragana(word.reading)])].map((text) => ({
        text,
        tiles: [{ surface: text, base: word.written, reading: word.reading, itemId: item.id }],
      })),
      // FR-229 (#303): after the taught reading, so `testsFacet` still sees the original first.
      ...(word.alsoAccepted?.reading ?? []).map((text) => ({
        text,
        tiles: [{ surface: text, base: word.written, reading: text, itemId: item.id }],
        source: 'also' as const,
      })),
    ],
  };
  return [{ type: TYPED_ANSWER_TYPE, payload, answerClip: itemClip(item) }];
}

/**
 * EX-04: type the gloss of a term, or a word from its meaning. A kana is only asked for its sound:
 * typed as kana, its romaji would turn into the shown kana itself. A kanji is asked for its
 * meaning, or for its reading in a word when the facet asked for is `reading`; a word is asked
 * for its reading when the facet is `reading`.
 */
const typedAnswer: ExerciseGenerator = (item, context) => {
  const target = card(item, context);
  if (!target) return [];
  if (target.kanji && context.facet === 'reading') {
    return typedKanjiReading(item, target.kanji, context);
  }
  if (item.type === 'word' && context.facet === 'reading') {
    const word = wordData(item);
    return word ? typedWordReading(item, word) : [];
  }
  const toTerm = item.type === 'word' && Math.random() < 0.5;
  const tile = {
    surface: target.term,
    base: target.term,
    reading: target.reading,
    itemId: item.id,
  };
  const payload: TypedAnswerPayload = toTerm
    ? {
        prompt: target.glossPrompt,
        answerLanguage: 'target',
        accept: [{ text: target.term, tiles: [tile] }],
      }
    : {
        prompt: target.termPrompt,
        answerLanguage: 'base',
        accept: [
          ...target.glosses.map((text) => ({ text, tiles: [] })),
          ...target.alsoGlosses.map((text) => ({ text, tiles: [], source: 'also' as const })),
        ],
        itemId: item.id,
        ...(target.promptWord && { promptWord: target.promptWord }),
      };
  return [{ type: TYPED_ANSWER_TYPE, payload, ...(toTerm && { answerClip: itemClip(item) }) }];
};

export const HEARD_PROMPT = 'What did you hear?';
export const HEARD_MEANING_PROMPT = 'What does it mean?';
export const DICTATION_PROMPT = 'Type what you hear, in kana.';

/** FR-045: a word heard on its own: its clip, else the device voice saying its reading. */
export const wordAudio = (item: Item, word: WordData): ListeningAudio => ({
  text: word.written,
  reading: word.reading,
  itemId: item.id,
});

/** FR-045: a sentence of the word heard: the sentence's clip, else its tiles' reading. */
export const sentenceAudio = (
  item: Item,
  { sentence, tiles }: ReturnType<typeof wordSentences>[number],
): ListeningAudio => ({
  text: sentence.text,
  reading: readingOf(tiles),
  itemId: item.id,
  sentenceId: sentence.id,
});

export const wordOf = (item: Item) => (item.type === 'word' ? wordData(item) : undefined);

/**
 * EX-07 (FR-045): hear a sentence of the word and pick its translation among those of 3 other
 * sentences; or hear the word and pick it, or its meaning, among 3 taught words (as EX-01) that
 * do not sound the same, so the audio tells them apart.
 */
const listenChoose: ExerciseGenerator = (item, context) => {
  const target = item.type === 'word' ? card(item, context) : undefined;
  if (!target) return [];
  const heard = shuffled(wordSentences(item, context.sentences))[0];
  const translations = shuffled([...new Set(context.sentences.map((s) => s.translation))])
    .filter((t) => t !== heard?.sentence.translation)
    .slice(0, 3);
  if (heard && translations.length === 3 && Math.random() < 0.5) {
    const options = shuffled([heard.sentence.translation, ...translations]);
    const payload: ListenChoosePayload = {
      prompt: HEARD_MEANING_PROMPT,
      audio: sentenceAudio(item, heard),
      options: options.map((text) => ({ text })),
      correct: options.indexOf(heard.sentence.translation),
    };
    return [{ type: LISTEN_CHOOSE_TYPE, payload }];
  }
  const sound = toHiragana(target.reading);
  const others = distractors(
    target,
    {
      ...context,
      taughtItems: context.taughtItems.filter((other) => {
        const c = other.id === item.id ? undefined : card(other, context);
        return !c || toHiragana(c.reading) !== sound;
      }),
    },
    3,
  );
  if (!others) return [];
  const options = shuffled([target, ...others]);
  const said = Math.random() < 0.5;
  const payload: ListenChoosePayload = {
    prompt: said ? HEARD_PROMPT : HEARD_MEANING_PROMPT,
    audio: wordAudio(item, wordOf(item)!),
    options: options.map((c) => ({ text: said ? c.term : c.gloss, itemId: c.item.id })),
    correct: options.indexOf(target),
  };
  return [{ type: LISTEN_CHOOSE_TYPE, payload }];
};

/**
 * EX-08 (FR-045): hear the word, or a sentence of it, and type it in kana. The first accepted
 * answer (the feedback) is the hiragana reading; the text as written (kanji, katakana) and its
 * kana spellings are accepted too, through the tiles (FR-143).
 */
// shortcut: a sentence typed partly in kanji and partly as kana for a katakana word matches
// neither accepted entry; if learners report such answers marked wrong, upgrade by giving
// each tile its own kana alternative in checkAnswer.
const dictation: ExerciseGenerator = (item, context) => {
  const word = wordOf(item);
  if (!word) return [];
  const heard = shuffled(wordSentences(item, context.sentences))[0];
  const tile: Tile = {
    surface: word.written,
    base: word.written,
    reading: word.reading,
    itemId: item.id,
  };
  const [text, tiles, audio] =
    heard && Math.random() < 0.5
      ? [heard.sentence.text, heard.tiles, sentenceAudio(item, heard)]
      : [word.written, [tile], wordAudio(item, word)];
  const kana = tiles.map((t) => ({ ...t, surface: toHiragana(t.reading) }));
  const spoken = kana.map((t) => t.surface).join('');
  const payload: DictationPayload = {
    prompt: DICTATION_PROMPT,
    audio,
    accept: [{ text: spoken, tiles: kana }, ...(text === spoken ? [] : [{ text, tiles }])],
  };
  const answerClip = audio.sentenceId ? sentenceClip(audio.sentenceId) : itemClip(item);
  return [{ type: DICTATION_TYPE, payload, answerClip }];
};

/**
 * The reading of `kanji` inside a word, or undefined when it cannot be told for sure: the kanji
 * must appear once, and the kana around it fix the reading, or one of its readings (or the
 * sokuon form, がく as がっ) is the only one that fits next to the other kanji.
 */
// shortcut: rendaku (かわ as がわ) and words with kanji on both sides are skipped; upgrade when
// kanji lessons run short of reading exercises.
export function readingInWord(kanji: KanjiData, written: string, reading: string) {
  const at = written.indexOf(kanji.character);
  if (at < 0 || at !== written.lastIndexOf(kanji.character)) return undefined;
  const [before, after] = [written.slice(0, at), written.slice(at + kanji.character.length)];
  const [kanaBefore, kanaAfter] = [KANA_ONLY.test(before), KANA_ONLY.test(after)];
  const whole = toHiragana(reading);
  if (kanaBefore && !whole.startsWith(toHiragana(before))) return undefined;
  if (kanaAfter && !whole.endsWith(toHiragana(after))) return undefined;
  if (kanaBefore && kanaAfter) {
    const middle = whole.slice(before.length, whole.length - after.length);
    return middle || undefined;
  }
  const candidates = readingsOf(kanji).flatMap((r) =>
    /[くつちき]$/u.test(r) ? [r, `${r.slice(0, -1)}っ`] : [r],
  );
  const fits = kanaBefore
    ? candidates.filter((r) => whole.startsWith(toHiragana(before) + r))
    : kanaAfter
      ? candidates.filter((r) => whole.endsWith(r + toHiragana(after)))
      : [];
  return fits.length === 1 ? fits[0] : undefined;
}

/**
 * EX-09: how a kanji is read in a taught word that uses it, among up to 3 wrong readings: the
 * kanji's own other readings first, then readings of other taught kanji of its level.
 */
const readingInContext: ExerciseGenerator = (item, { taughtItems }) => {
  const kanji = item.type === 'kanji' ? kanjiData(item) : undefined;
  if (!kanji) return [];
  const use = kanjiUses(kanji, taughtItems)[0];
  if (!use) return [];
  const others = shuffled(
    taughtItems.flatMap((other) => {
      const data =
        other.id !== item.id && other.type === 'kanji' && other.levelCode === item.levelCode
          ? kanjiData(other)
          : undefined;
      return data ? readingsOf(data) : [];
    }),
  );
  const wrong = [...new Set([...shuffled(readingsOf(kanji)), ...others])]
    .filter((r) => r !== use.reading)
    .slice(0, 3);
  if (wrong.length === 0) return [];
  const options = shuffled([use.reading, ...wrong]);
  const payload: ReadingInContextPayload = {
    prompt: `How is ${kanji.character} read in ${use.written}?`,
    word: { text: use.written, itemId: use.item.id },
    kanji: { text: kanji.character, itemId: item.id },
    options: options.map((text) => ({ text })),
    correct: options.indexOf(use.reading),
  };
  return [{ type: READING_IN_CONTEXT_TYPE, payload }];
};

/**
 * EX-10: the requested form of a taught verb or adjective, accepting its kanji and kana
 * spellings. Words with no supported part-of-speech code get no exercise.
 */
// shortcut: the form is picked at random from those the word's class supports; a grammar point
// cannot yet name the forms it drills (its formation rows), upgrade with the grammar drills.
const conjugateGenerator: ExerciseGenerator = (item) => {
  const word = item.type === 'word' ? wordData(item) : undefined;
  const pos = word?.senses.flatMap((s) => s.partsOfSpeech).find((code) => formsFor(code).length);
  if (!word || !pos) return [];
  const form = shuffled(formsFor(pos))[0]!;
  const [written, reading] = [word.written, word.reading].map((text) => conjugate(text, pos, form));
  if (!written || !reading) return [];
  const payload: ConjugatePayload = {
    prompt: FORM_LABELS[form],
    word: word.written,
    accept: [...new Set([written, reading])].map((text) => ({
      text,
      tiles: [{ surface: text, base: word.written, reading, itemId: item.id }],
    })),
  };
  return [{ type: CONJUGATE_TYPE, payload }];
};

/** The character a kanji or kana item is drawn as, or undefined for other items. */
export function drawnCharacter(item: Item): string | undefined {
  const data = effective(item);
  if (item.type === 'kanji') return kanjiDataSchema.safeParse(data).data?.character;
  if (item.type === 'kana') return kanaDataSchema.safeParse(data).data?.character;
  return undefined;
}

/**
 * EX-11: trace a kanji or kana over its guide. The session builder leaves drawing exercises out
 * for characters without stroke data.
 */
const strokeTrace: ExerciseGenerator = (item) => {
  const character = drawnCharacter(item);
  if (!character) return [];
  const payload: StrokeTracePayload = { itemKey: item.key, character };
  return [{ type: STROKE_TRACE_TYPE, payload }];
};

/** EX-12: draw a kanji from memory, given its primary meaning. */
// shortcut: kanji only; a kana would be asked by its romaji, which only the kana section shows
// (FR-141). Add it if kana lessons get a drawing step.
const drawMemory: ExerciseGenerator = (item) => {
  const kanji = item.type === 'kanji' ? kanjiData(item) : undefined;
  if (!kanji) return [];
  const payload: DrawMemoryPayload = {
    itemKey: item.key,
    character: kanji.character,
    prompt: `Draw the kanji that means “${kanji.meanings[0]!}”.`,
  };
  return [{ type: DRAW_MEMORY_TYPE, payload }];
};

/** Exercise generators keyed by exercise type id. */
export const generators: Record<string, ExerciseGenerator> = {
  [CHOICE_TYPE]: choice,
  [MATCH_PAIRS_TYPE]: matchPairs,
  [WORD_BANK_TYPE]: wordBank,
  [FILL_BLANK_TYPE]: fillBlank,
  [REORDER_TYPE]: reorder,
  [TYPED_ANSWER_TYPE]: typedAnswer,
  [READING_IN_CONTEXT_TYPE]: readingInContext,
  [CONJUGATE_TYPE]: conjugateGenerator,
  [STROKE_TRACE_TYPE]: strokeTrace,
  [DRAW_MEMORY_TYPE]: drawMemory,
  [LISTEN_CHOOSE_TYPE]: listenChoose,
  [DICTATION_TYPE]: dictation,
};
