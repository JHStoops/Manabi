import type {
  DictationPayload,
  Exercise,
  PracticeMode,
  TeachingCardFields,
  TypedAnswerPayload,
} from '@manabi/core';
import { DICTATION_TYPE, drawWithoutRepeats, shuffle, TYPED_ANSWER_TYPE } from '@manabi/core';

// FR-246: numbers, prices, clock times and dates, a Spanish practice mode.

const UNITS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve']; // prettier-ignore
const TENS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa']; // prettier-ignore
const HUNDREDS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos']; // prettier-ignore

/** Before mil, millones or a masculine noun uno loses its o: veintiún mil, un peso. */
export const beforeNoun = (number: string) =>
  number.replace(/veintiuno$/, 'veintiún').replace(/\buno$/, 'un');

/** 0 to 999,999,999 in words. */
export function readNumber(n: number): string {
  if (n < 30) return UNITS[n]!;
  if (n < 100) return TENS[Math.floor(n / 10)]! + (n % 10 ? ` y ${UNITS[n % 10]}` : '');
  if (n === 100) return 'cien';
  const rest = (size: number) => (n % size ? ` ${readNumber(n % size)}` : '');
  if (n < 1000) return HUNDREDS[Math.floor(n / 100)]! + rest(100);
  if (n < 1_000_000) {
    const thousands = Math.floor(n / 1000);
    return (thousands === 1 ? 'mil' : `${beforeNoun(readNumber(thousands))} mil`) + rest(1000);
  }
  const millions = Math.floor(n / 1_000_000);
  return (
    (millions === 1 ? 'un millón' : `${beforeNoun(readNumber(millions))} millones`) +
    rest(1_000_000)
  );
}

/** 1,280 as the course writes it (Mexico and most of Central America write the comma). */
const grouped = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

/** Un peso, cien pesos, un millón de pesos. */
export function readPrice(n: number): string {
  if (n === 1) return 'un peso';
  return `${beforeNoun(readNumber(n))}${n % 1_000_000 === 0 ? ' de' : ''} pesos`;
}

/** A clock time, the usual way first: son las tres y media, son las tres y treinta. */
export function readTime(hour: number, minute: number): string[] {
  const the = (h: number) => (h === 1 ? 'la una' : `las ${UNITS[h]}`);
  const now = `${hour === 1 ? 'es' : 'son'} ${the(hour)}`;
  if (minute === 0) return [now, `${now} en punto`];
  const said = [
    ...(minute === 15 ? ['y cuarto'] : minute === 30 ? ['y media'] : []),
    `y ${readNumber(minute)}`,
    readNumber(minute),
  ].map((past) => `${now} ${past}`);
  if (minute <= 30) return said;
  const left = 60 - minute;
  const next = (hour % 12) + 1;
  const to = left === 15 ? ['cuarto', 'un cuarto', 'quince'] : [readNumber(left)];
  return [
    ...said,
    ...to.map((n) => `${next === 1 ? 'es' : 'son'} ${the(next)} menos ${n}`),
    ...to.flatMap((n) =>
      [`${left === 1 || n.endsWith('cuarto') ? 'falta' : 'faltan'} `, 'son ', ''].map(
        (start) => `${start}${n} para ${the(next)}`,
      ),
    ),
  ];
}
/** Without its start: las tres y media, tres y media. */
const shortTimes = (times: readonly string[]) =>
  times.flatMap((t) => {
    const bare = t.replace(/^(?:son|es) (?=las? )/, '');
    return [t, bare, bare.replace(/^las? /, '')];
  });

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']; // prettier-ignore
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']; // prettier-ignore
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Ways to say a date: el primero de mayo, also el uno de mayo. */
export function readDate(month: number, day: number): string[] {
  const days = day === 1 ? ['primero', 'uno'] : [readNumber(day)];
  // Peru and Uruguay write setiembre.
  const months = [MONTHS[month - 1]!, ...(month === 9 ? ['setiembre'] : [])];
  return months.flatMap((m) => days.map((d) => `el ${d} de ${m}`));
}
const withoutThe = (dates: readonly string[]) => dates.flatMap((d) => [d, d.replace(/^el /, '')]);

const between = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;

const spanish = (texts: readonly string[]) =>
  texts.map((text) => ({ text, tiles: [{ surface: text, base: text, reading: text }] }));

/** EX-04: typed in words. */
function typed(prompt: string, answers: readonly string[]): Exercise {
  const payload: TypedAnswerPayload = {
    prompt,
    answerLanguage: 'target',
    accept: spanish([...new Set(answers)]),
  };
  return { type: TYPED_ANSWER_TYPE, payload };
}

/** EX-08: heard, and typed in words or in digits. The value is no item, so its clip is the session's. */
function heard(written: readonly string[], answers: readonly string[]): Exercise {
  const digits = written.flatMap((w) => [w, w.replace(/,/g, '')]);
  const payload: DictationPayload = {
    prompt: 'Type what you hear, in words or in digits.',
    audio: { text: answers[0]!, reading: answers[0]! },
    accept: spanish([...new Set([...answers, ...digits])]),
  };
  return { type: DICTATION_TYPE, payload };
}

const number = () => pick([between(11, 99), between(101, 999), between(1001, 99_999)]);
const price = () => pick([between(1, 99), between(100, 999), between(10, 99) * 100]);
const time = () => ({ hour: between(1, 12), minute: pick([0, 15, 30, 45, between(1, 59)]) });
const clock = (t: { hour: number; minute: number }) =>
  `${t.hour}:${String(t.minute).padStart(2, '0')}`;
const date = () => {
  const month = between(1, 12);
  return { month, day: pick([1, between(1, MONTH_DAYS[month - 1]!)]) };
};

/** A sub-skill: its FR-041 teaching card and the exercises that use it. */
interface Topic {
  card: TeachingCardFields;
  exercises: readonly (() => Exercise)[];
}
const card = (term: string, meaning: string, examples: readonly string[]): TeachingCardFields => ({
  term,
  reading: examples.join('; '),
  meaning,
  spoken: '',
});

const TOPICS: readonly Topic[] = [
  {
    card: card(
      'los números',
      'Numbers: y joins only tens and units; 100 alone is cien, then ciento; mil has no un',
      [21, 45, 100, 128, 500, 1000, 2350].map((n) => `${grouped(n)} ${readNumber(n)}`),
    ),
    exercises: [
      () => {
        const n = number();
        return typed(`Write ${grouped(n)} in words`, [readNumber(n)]);
      },
      () => {
        const n = number();
        return heard([grouped(n)], [readNumber(n)]);
      },
    ],
  },
  {
    card: card(
      'los precios',
      'Prices: the number, then pesos; uno becomes un before pesos',
      [1, 31, 100, 250].map((n) => `$${n} ${readPrice(n)}`),
    ),
    exercises: [
      () => {
        const n = price();
        return typed(`Write $${grouped(n)} (pesos) in words`, [readPrice(n)]);
      },
      () => {
        const n = price();
        return heard([`$${grouped(n)}`, `${grouped(n)} pesos`], [readPrice(n)]);
      },
    ],
  },
  {
    card: card(
      'la hora',
      'Clock times: es la una, but son las dos, tres…; y cuarto is quarter past, y media half past',
      [
        [1, 0],
        [2, 15],
        [3, 30],
        [4, 45],
      ].map(([h, m]) => `${clock({ hour: h!, minute: m! })} ${readTime(h!, m!)[0]}`),
    ),
    exercises: [
      () => {
        const t = time();
        return typed(
          `What time is it? ${clock(t)} (in words)`,
          shortTimes(readTime(t.hour, t.minute)),
        );
      },
      () => {
        const t = time();
        return heard([clock(t)], shortTimes(readTime(t.hour, t.minute)));
      },
    ],
  },
  {
    card: card(
      'la fecha',
      'Dates: el, the day, de, the month; the first is el primero',
      [
        [5, 1],
        [9, 16],
        [12, 25],
      ].map(([m, d]) => `${MONTH_NAMES[m! - 1]} ${d} ${readDate(m!, d!)[0]}`),
    ),
    exercises: [
      () => {
        const { month, day } = date();
        return typed(
          `Write “${MONTH_NAMES[month - 1]} ${day}” in Spanish, in words`,
          withoutThe(readDate(month, day)),
        );
      },
      () => {
        const { month, day } = date();
        return heard(
          [`${day} de ${MONTHS[month - 1]}`, `el ${day} de ${MONTHS[month - 1]}`],
          withoutThe(readDate(month, day)),
        );
      },
    ],
  },
];

export const numbersMode: PracticeMode = {
  id: 'numbers-time',
  title: 'Numbers, prices, times and dates',
  description:
    'Write and understand numbers, prices, clock times and dates: veintidós, cien pesos, las tres y media.',
  recommendedFrom: { levelCode: 'A1', unit: 8 },
  generate: (count) => {
    // FR-041: at most 3 sub-skills a session, so a beyond session shows at most 3 cards.
    const pool = shuffle(TOPICS).slice(0, 3);
    const drawn = drawWithoutRepeats(
      count,
      () => {
        const topic = pick(pool);
        return { topic, exercise: pick(topic.exercises)() };
      },
      ({ exercise: { type, payload } }) => {
        const { prompt, audio } = payload as Partial<DictationPayload>;
        return `${type}|${audio?.text ?? prompt}`;
      },
    );
    return {
      exercises: drawn.map((d) => d.exercise),
      cards: [...new Set(drawn.map((d) => d.topic))].map((t) => t.card),
    };
  },
};
