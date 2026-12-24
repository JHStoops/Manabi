import { CHOICE_TYPE } from './exercises/choice';
import type { ChoicePayload } from './exercises/choice';
import { REORDER_TYPE } from './exercises/reorder';
import type { ReorderPayload } from './exercises/reorder';
import type { Exercise } from './exerciseRegistry';
import type { PracticeMode, TeachingCardDetail, TeachingCardFields } from './languagePlugin';
import type { Tile } from './sentence';
import { shuffle } from './spacedLanguage';

// FR-267 (#604): the practice mode for a language's common sayings. A plugin brings its list and how
// its words are written; everything here is the same for every language.

/** A text with its words, so that readings (furigana, stress marks) can be shown above them. */
export interface SayingText {
  text: string;
  tiles: Tile[];
}

/** How a saying is used today. `rude` and `dated` ones say so on their card. */
export type SayingUse = 'everyday' | 'proverb' | 'dated' | 'rude';

const USE_LABELS: Record<SayingUse, string> = {
  everyday: 'Everyday',
  proverb: 'A proverb, known by everyone',
  dated: 'Old-fashioned',
  rude: 'Rude: understand it, but be careful with it',
};

export interface Saying extends SayingText {
  /** Where the ending that "finish the saying" asks for starts in `text`. */
  endingAt: number;
  /** Word for word in the base language. */
  literal: string;
  /** What it means: short, as it is an answer to choose. */
  meaning: string;
  /** A saying of the base language for the same idea; null when there is none. */
  equivalent: string | null;
  use: SayingUse;
  /** Level code of the course. */
  level: string;
  /** Sayings that share an idea are never wrong options for each other. */
  idea: string;
  /** A situation it fits, for "which saying fits?". */
  situation: string;
  example: SayingText & { translation: string };
  /** Where the saying was found, e.g. a dictionary entry. */
  source: string;
  /** Another line for the card: a warning, or the form people often shorten it to. */
  note: string | null;
  /** What the learner's pick is matched with, for a mode with options (where it is said, say). */
  groups?: readonly string[];
  /** Shown on the card with the plugin's `groupLabel`, e.g. "Mexico". */
  groupText?: string;
}

/**
 * One saying per line, its fields separated by `|`:
 * `text | word for word | meaning | saying in the base language | use | level | idea | situation |
 * example | translation | source | note`, the last one optional. `//` in the text starts its ending.
 * `write` turns the plugin's notation into a text and its words; `writeExample` does so for an
 * example, where a language needs another way.
 */
export function parseSayings(
  lines: string,
  write: (notation: string) => SayingText,
  writeExample = write,
): Saying[] {
  return lines
    .trim()
    .split('\n')
    .map((line) => {
      const fields = line.split('|').map((field) => field.trim());
      const [text, literal, meaning, equivalent, use, level, idea, situation, ...rest] = fields;
      const [example, translation, source, note] = rest;
      const [start, ending, ...more] = text!.split('//').map((part) => part.trim());
      if (fields.length < 11 || fields.length > 12 || !ending || more.length > 0) {
        throw new Error(`Not a saying: ${line}`);
      }
      const whole = write(`${start} ${ending}`);
      return {
        ...whole,
        endingAt: whole.text.length - write(ending).text.length,
        literal: literal!,
        meaning: meaning!,
        equivalent: equivalent || null,
        use: use as SayingUse,
        level: level!,
        idea: idea!,
        situation: situation!,
        example: { ...writeExample(example!), translation: translation! },
        source: source!,
        note: note || null,
      };
    });
}

/** Sayings in a session, each asked about in two ways. */
export const SAYINGS_PER_SESSION = 5;

export interface SayingsModeOptions extends Pick<
  PracticeMode,
  'title' | 'description' | 'recommendedFrom' | 'options'
> {
  sayings: readonly Saying[];
  /** The course's level codes, easiest first. */
  levels: readonly string[];
  /** The text the speaker button says. */
  spoken: (saying: SayingText) => string;
  /** The line under a saying on its card (its reading); null for none. */
  reading: (saying: SayingText) => string | null;
  /** What `groupText` is called on the card, e.g. "Where". */
  groupLabel?: string;
  /** The option whose sayings may stand among the wrong options of any other one. */
  sharedGroup?: string;
}

const start = (saying: Saying) => saying.text.slice(0, saying.endingAt).trimEnd();
const ending = (saying: Saying) => saying.text.slice(saying.endingAt);

/**
 * 3 sayings that are wrong for `saying`: of other ideas than it, and of 3 different texts. Null when
 * the pool has too few.
 */
function wrongTexts(saying: Saying, pool: readonly Saying[], text: (s: Saying) => string) {
  const wrong = new Map<string, Saying>();
  for (const other of shuffle(pool)) {
    if (other.idea === saying.idea || text(other) === text(saying)) continue;
    if (!wrong.has(text(other))) wrong.set(text(other), other);
    if (wrong.size === 3) return [...wrong.keys()];
  }
  return null;
}

type Make = (saying: Saying, pool: readonly Saying[]) => Exercise | null;

const choice =
  (text: (s: Saying) => string, ask: (s: Saying) => Omit<ChoicePayload, 'options' | 'correct'>) =>
  (saying: Saying, pool: readonly Saying[]): Exercise | null => {
    const wrong = wrongTexts(saying, pool, text);
    if (!wrong) return null;
    const options = shuffle([text(saying), ...wrong]);
    const payload: ChoicePayload = {
      ...ask(saying),
      options: options.map((option) => ({ text: option })),
      correct: options.indexOf(text(saying)),
    };
    return { type: CHOICE_TYPE, payload };
  };

/** EX-06: its words in order, with its meaning as the prompt. Two words are too few to order. */
const putInOrder: Make = (saying) => {
  if (saying.tiles.length < 3) return null;
  const payload: ReorderPayload = {
    prompt: `Put the saying in order: "${saying.meaning}"`,
    answer: { text: saying.text, tiles: saying.tiles },
    acceptedOrders: [saying.tiles.map((_, i) => i)],
  };
  return { type: REORDER_TYPE, payload };
};

/** FR-267: a language's practice mode for sayings, made from its list. */
export function sayingsMode(mode: SayingsModeOptions): PracticeMode {
  const { sayings, levels, spoken, reading, groupLabel, sharedGroup } = mode;

  const promptWord = (saying: Saying) => ({
    text: saying.text,
    reading: reading(saying),
    meaning: null,
    spoken: spoken(saying),
  });
  const kinds: readonly Make[] = [
    choice(
      (s) => s.meaning,
      (s) => ({ prompt: `What does this saying mean? ${s.text}`, promptWord: promptWord(s) }),
    ),
    choice(
      (s) => s.text,
      (s) => ({ prompt: `Which saying means "${s.meaning}"?` }),
    ),
    choice(ending, (s) => ({
      prompt: `Finish the saying that means "${s.meaning}": ${start(s)} …`,
    })),
    choice(
      (s) => s.text,
      (s) => ({ prompt: `${s.situation} Which saying fits?` }),
    ),
    putInOrder,
  ];

  function card(saying: Saying): TeachingCardFields {
    const details: TeachingCardDetail[] = [{ label: 'Word for word', text: saying.literal }];
    if (saying.equivalent) details.push({ label: 'In English', text: saying.equivalent });
    if (saying.groupText) details.push({ label: groupLabel ?? 'Use', text: saying.groupText });
    details.push({ label: 'How it is used', text: USE_LABELS[saying.use] });
    if (saying.note) details.push({ label: 'Note', text: saying.note });
    const { text, tiles, translation } = saying.example;
    details.push({ label: 'Example', text: translation, target: { text, tiles } });
    return {
      term: saying.text,
      termTiles: saying.tiles,
      reading: reading(saying),
      meaning: saying.meaning,
      spoken: spoken(saying),
      details,
    };
  }

  /** The learner's levels first, in any order; then the next ones, the easiest first. */
  function pick(pool: readonly Saying[], reached: readonly string[]) {
    const rank = (saying: Saying) =>
      reached.includes(saying.level) ? -1 : levels.indexOf(saying.level);
    return shuffle(pool)
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, SAYINGS_PER_SESSION);
  }

  return {
    id: 'sayings',
    title: mode.title,
    description: mode.description,
    recommendedFrom: mode.recommendedFrom,
    options: mode.options,
    alwaysTeach: true,
    generate: (count, context) => {
      const picked = context?.options.map((option) => option.id) ?? [];
      const inGroups = (ids: readonly string[]) =>
        sayings.filter((s) => s.groups?.some((group) => ids.includes(group)));
      const asked = picked.length > 0 ? inGroups(picked) : sayings;
      const wrong =
        picked.length > 0 && sharedGroup !== undefined ? inGroups([...picked, sharedGroup]) : asked;
      const chosen = pick(asked, context?.levels ?? []);
      // Each saying in different ways, each in its own order; the ways are gone through in turns.
      const made = chosen.map((saying) =>
        shuffle(kinds).flatMap((make) => make(saying, wrong) ?? []),
      );
      const turns = Math.max(0, ...made.map((list) => list.length));
      const exercises = Array.from({ length: turns }, (_, turn) =>
        shuffle(made.flatMap((list) => list[turn] ?? [])),
      );
      return { exercises: exercises.flat().slice(0, count), cards: chosen.map(card) };
    },
  };
}
