import type {
  ChoicePayload,
  Exercise,
  PracticeMode,
  TeachingCardFields,
  TypedAnswerPayload,
} from '@manabi/core';
import { drawDistinct, questionKey, shuffled } from './generators';

// #290: counter practice, a Japanese practice mode (FR-240: counters are Japanese knowledge, so
// the table and its exercises live here, not in core, api or web).

/** The numbers each counter is read with; 何 asks "how many". */
export const COUNTS = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  '100',
  '1000',
  '何',
] as const;
export type Count = (typeof COUNTS)[number];

const ENGLISH_NUMBERS = 'one two three four five six seven eight nine ten'.split(' ');

export interface Counter {
  counter: string;
  /** What it counts, in English. */
  counts: string;
  /** Example nouns as [singular, plural], in English: the learner may not have met them. */
  nouns: readonly (readonly [string, string])[];
  /**
   * Kana readings in `COUNTS` order, the usual one first and common variants after a slash.
   * Null: the counter is not used with that number.
   */
  readings: readonly (string | null)[];
}

/** The counter table: readings with their sound changes and irregulars. */
export const counters: readonly Counter[] = [
  {
    counter: '本',
    counts: 'long, thin objects',
    nouns: [
      ['pencil', 'pencils'],
      ['bottle', 'bottles'],
      ['umbrella', 'umbrellas'],
    ],
    readings: [
      'いっぽん',
      'にほん',
      'さんぼん',
      'よんほん',
      'ごほん',
      'ろっぽん',
      'ななほん',
      'はっぽん/はちほん',
      'きゅうほん',
      'じゅっぽん/じっぽん',
      'ひゃっぽん',
      'せんぼん',
      'なんぼん',
    ],
  },
  {
    counter: '枚',
    counts: 'flat, thin objects',
    nouns: [
      ['sheet of paper', 'sheets of paper'],
      ['T-shirt', 'T-shirts'],
      ['stamp', 'stamps'],
    ],
    readings: [
      'いちまい',
      'にまい',
      'さんまい',
      'よんまい',
      'ごまい',
      'ろくまい',
      'ななまい/しちまい',
      'はちまい',
      'きゅうまい',
      'じゅうまい',
      'ひゃくまい',
      'せんまい',
      'なんまい',
    ],
  },
  {
    counter: '匹',
    counts: 'small animals, fish and insects',
    nouns: [
      ['cat', 'cats'],
      ['fish', 'fish'],
      ['dog', 'dogs'],
    ],
    readings: [
      'いっぴき',
      'にひき',
      'さんびき',
      'よんひき',
      'ごひき',
      'ろっぴき',
      'ななひき',
      'はっぴき/はちひき',
      'きゅうひき',
      'じゅっぴき/じっぴき',
      'ひゃっぴき',
      'せんびき',
      'なんびき',
    ],
  },
  {
    counter: '人',
    counts: 'people',
    nouns: [
      ['friend', 'friends'],
      ['student', 'students'],
      ['child', 'children'],
    ],
    readings: [
      'ひとり',
      'ふたり',
      'さんにん',
      'よにん',
      'ごにん',
      'ろくにん',
      'ななにん/しちにん',
      'はちにん',
      'きゅうにん/くにん',
      'じゅうにん',
      'ひゃくにん',
      'せんにん',
      'なんにん',
    ],
  },
  {
    counter: '個',
    counts: 'small, compact objects',
    nouns: [
      ['egg', 'eggs'],
      ['eraser', 'erasers'],
      ['ice cube', 'ice cubes'],
    ],
    readings: [
      'いっこ',
      'にこ',
      'さんこ',
      'よんこ',
      'ごこ',
      'ろっこ',
      'ななこ',
      'はっこ/はちこ',
      'きゅうこ',
      'じゅっこ/じっこ',
      'ひゃっこ',
      'せんこ',
      'なんこ',
    ],
  },
  {
    counter: '台',
    counts: 'machines and vehicles',
    nouns: [
      ['car', 'cars'],
      ['computer', 'computers'],
      ['bicycle', 'bicycles'],
    ],
    readings: [
      'いちだい',
      'にだい',
      'さんだい',
      'よんだい',
      'ごだい',
      'ろくだい',
      'ななだい',
      'はちだい',
      'きゅうだい',
      'じゅうだい',
      'ひゃくだい',
      'せんだい',
      'なんだい',
    ],
  },
  {
    counter: '冊',
    counts: 'books and other bound volumes',
    nouns: [
      ['book', 'books'],
      ['notebook', 'notebooks'],
      ['magazine', 'magazines'],
    ],
    readings: [
      'いっさつ',
      'にさつ',
      'さんさつ',
      'よんさつ',
      'ごさつ',
      'ろくさつ',
      'ななさつ',
      'はっさつ',
      'きゅうさつ',
      'じゅっさつ/じっさつ',
      'ひゃくさつ/ひゃっさつ',
      'せんさつ',
      'なんさつ',
    ],
  },
  {
    counter: '杯',
    counts: 'cups, glasses and bowls of food or drink',
    nouns: [
      ['cup of tea', 'cups of tea'],
      ['glass of water', 'glasses of water'],
      ['bowl of rice', 'bowls of rice'],
    ],
    readings: [
      'いっぱい',
      'にはい',
      'さんばい',
      'よんはい',
      'ごはい',
      'ろっぱい',
      'ななはい',
      'はっぱい/はちはい',
      'きゅうはい',
      'じゅっぱい/じっぱい',
      'ひゃっぱい',
      'せんばい',
      'なんばい',
    ],
  },
  {
    counter: '回',
    counts: 'times something happens',
    nouns: [['time', 'times']],
    readings: [
      'いっかい',
      'にかい',
      'さんかい/さんがい',
      'よんかい',
      'ごかい',
      'ろっかい',
      'ななかい',
      'はっかい/はちかい',
      'きゅうかい',
      'じゅっかい/じっかい',
      'ひゃっかい',
      'せんかい',
      'なんかい/なんがい',
    ],
  },
  {
    counter: 'つ',
    counts: 'things in general, up to ten',
    nouns: [
      ['question', 'questions'],
      ['idea', 'ideas'],
      ['thing', 'things'],
    ],
    readings: [
      'ひとつ',
      'ふたつ',
      'みっつ',
      'よっつ',
      'いつつ',
      'むっつ',
      'ななつ',
      'やっつ',
      'ここのつ',
      'とお',
      null,
      null,
      'いくつ',
    ],
  },
];

/** 個 and つ both count small things in general, so neither is a wrong answer for the other. */
const GENERAL = ['個', 'つ'];

/** The readings of `count` with the counter, usual first; empty when the pair is not used. */
export const readingsOf = (c: Counter, count: Count): string[] =>
  c.readings[COUNTS.indexOf(count)]?.split('/') ?? [];

/**
 * How the number and counter are written: 3本, 何本; つ's 10 is 十 (a bare 10 is not Japanese, so
 * the grader would take it as a non-answer) and its 何 is いくつ.
 */
export function writtenOf(c: Counter, count: Count): string {
  if (c.counter !== 'つ') return count + c.counter;
  return count === '10' ? '十' : count === '何' ? 'いくつ' : count + c.counter;
}

const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;
const numbers = (c: Counter) => COUNTS.filter((n) => n !== '何' && readingsOf(c, n).length > 0);
const english = (n: Count) =>
  n === '100' ? 'a hundred' : n === '1000' ? 'a thousand' : ENGLISH_NUMBERS[Number(n) - 1]!;
const accept = (texts: readonly string[]) => texts.map((text) => ({ text, tiles: [] }));
const typed = (prompt: string, answers: readonly string[]): Exercise => {
  const payload: TypedAnswerPayload = { prompt, answerLanguage: 'target', accept: accept(answers) };
  return { type: 'typed_answer', payload };
};

/**
 * EX-01: "Which counter for 3 pencils?", against three counters that cannot count it. 個 and つ are
 * never distractors: they can count most small things, so picking one is not plainly wrong.
 */
function choose(c: Counter): Exercise {
  const [, plural] = pick(c.nouns);
  const others = shuffled(counters.filter((o) => o !== c && !GENERAL.includes(o.counter))).slice(
    0,
    3,
  );
  const options = shuffled([c, ...others]);
  const n = pick(numbers(c).filter((x) => x !== '1'));
  const payload: ChoicePayload = {
    prompt: `Which counter for ${n} ${plural}?`,
    options: options.map((o) => ({ text: o.counter })),
    correct: options.indexOf(c),
  };
  return { type: 'choice', payload };
}

/** EX-04: "Read 3本" → さんぼん. Not つ's 十: read alone it is じゅう, not とお. */
function read(c: Counter): Exercise {
  const n = pick(numbers(c).filter((x) => c.counter !== 'つ' || x !== '10'));
  return typed(`Read ${writtenOf(c, n)}`, readingsOf(c, n));
}

/** EX-04: "six cups of tea" → ろっぱい or 6杯; for 個 and つ things, either counter. */
function reverse(c: Counter): Exercise {
  const n = pick(numbers(c));
  const [singular, plural] = pick(c.nouns);
  const fits = GENERAL.includes(c.counter)
    ? counters.filter((o) => GENERAL.includes(o.counter))
    : [c];
  const answers = fits.flatMap((o) =>
    readingsOf(o, n).length > 0 ? [...readingsOf(o, n), writtenOf(o, n)] : [],
  );
  return typed(`Say "${english(n)} ${n === '1' ? singular : plural}" in Japanese`, answers);
}

/** EX-04: ask "how many" with the counter: 何本 → なんぼん; つ asks いくつ. */
function howMany(c: Counter): Exercise {
  const answers = new Set([...readingsOf(c, '何'), writtenOf(c, '何')]);
  return typed(`Ask "how many?" about ${c.counts} (${c.counter})`, [...answers]);
}

/** FR-041: a teaching card for the counter: what it counts and every reading, sound changes too. */
const card = (c: Counter): TeachingCardFields => {
  const known = COUNTS.filter((n) => readingsOf(c, n).length > 0);
  return {
    term: c.counter,
    reading: known.map((n) => `${writtenOf(c, n)} ${readingsOf(c, n).join('/')}`).join('、'),
    meaning: `${c.counts} (${c.nouns.map(([, plural]) => plural).join(', ')})`,
    spoken: known.map((n) => readingsOf(c, n)[0]).join('、'),
  };
};

// Reading the number with its sound change is the hard part, so it gets the most questions.
const KINDS = [choose, read, read, reverse, reverse, howMany];

/** #290: Japanese counters, a practice mode (FR-240, FR-242). */
export const countersMode: PracticeMode = {
  id: 'counters',
  title: 'Counters',
  description: 'Pick the right counter and read numbers with it: 本, 枚, 匹, 人, つ and more.',
  // shortcut: placed by judgment, as the pack has no counters unit yet; point it at that unit
  // once the N5 path teaches counters.
  recommendedFrom: { levelCode: 'N5', unit: 3 },
  generate: (count) => {
    // FR-041: at most 3 counters a session, so a beyond session shows at most 3 cards.
    const pool = shuffled(counters).slice(0, 3);
    const drawn = drawDistinct(
      count,
      () => {
        const c = pick(pool);
        return { c, exercise: pick(KINDS)(c) };
      },
      (d) => questionKey(d.exercise),
    );
    return {
      exercises: drawn.map((d) => d.exercise),
      cards: [...new Set(drawn.map((d) => d.c))].map(card),
    };
  },
};
