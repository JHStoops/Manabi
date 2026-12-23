import type {
  DictationPayload,
  Exercise,
  PracticeMode,
  TeachingCardFields,
  TypedAnswerPayload,
} from '@manabi/core';
import { DICTATION_TYPE, drawWithoutRepeats, shuffle, TYPED_ANSWER_TYPE } from '@manabi/core';
import { withoutStress } from './stress';

// FR-246: numbers, prices, clock times and dates, a Russian practice mode.

const UNITS = ['ноль', 'оди́н', 'два', 'три', 'четы́ре', 'пять', 'шесть', 'семь', 'во́семь', 'де́вять', 'де́сять', 'оди́ннадцать', 'двена́дцать', 'трина́дцать', 'четы́рнадцать', 'пятна́дцать', 'шестна́дцать', 'семна́дцать', 'восемна́дцать', 'девятна́дцать']; // prettier-ignore
const TENS = ['', '', 'два́дцать', 'три́дцать', 'со́рок', 'пятьдеся́т', 'шестьдеся́т', 'се́мьдесят', 'во́семьдесят', 'девяно́сто']; // prettier-ignore
const HUNDREDS = ['', 'сто', 'две́сти', 'три́ста', 'четы́реста', 'пятьсо́т', 'шестьсо́т', 'семьсо́т', 'восемьсо́т', 'девятьсо́т']; // prettier-ignore

/** The form a noun takes after a number: 1 рубль, 2 рубля, 5 рублей. */
export function counted(n: number, [one, few, many]: readonly [string, string, string]): string {
  if (n % 100 > 10 && n % 100 < 20) return many;
  return n % 10 === 1 ? one : n % 10 > 1 && n % 10 < 5 ? few : many;
}

/** 0 to 999,999 in words; `feminine` before a feminine noun: одна́ мину́та, две ты́сячи. */
export function readNumber(n: number, feminine = false): string {
  const said: string[] = [];
  const thousands = Math.floor(n / 1000);
  if (thousands > 0) {
    if (thousands > 1) said.push(readNumber(thousands, true));
    said.push(counted(thousands, ['ты́сяча', 'ты́сячи', 'ты́сяч']));
  }
  const rest = n % 1000;
  if (rest >= 100) said.push(HUNDREDS[Math.floor(rest / 100)]!);
  const last = rest % 100;
  if (last >= 20) said.push(TENS[Math.floor(last / 10)]!);
  const unit = last >= 20 ? last % 10 : last;
  if (unit > 0 || n === 0)
    said.push(feminine && unit === 1 ? 'одна́' : feminine && unit === 2 ? 'две' : UNITS[unit]!);
  return said.join(' ');
}
/** Also right for 1,000 to 1,999: одна́ ты́сяча. */
const alsoNumber = (n: number) => {
  const said = readNumber(n);
  return n >= 1000 && n < 2000 ? [said, `одна́ ${said}`] : [said];
};

/** 1 280, as Russians write it. */
const grouped = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');

const RUBLES = ['рубль', 'рубля́', 'рубле́й'] as const;
export const readPrice = (n: number): string => `${readNumber(n)} ${counted(n, RUBLES)}`;

const HOURS = ['час', 'часа́', 'часо́в'] as const;
const MINUTES = ['мину́та', 'мину́ты', 'мину́т'] as const;
/** The hour under way, in the genitive: полови́на второ́го is 1:30. */
const OF_HOUR = ['', 'пе́рвого', 'второ́го', 'тре́тьего', 'четвёртого', 'пя́того', 'шесто́го', 'седьмо́го', 'восьмо́го', 'девя́того', 'деся́того', 'оди́ннадцатого', 'двена́дцатого']; // prettier-ignore

/** A clock time, the usual way first: три часа́ пятна́дцать мину́т, три пятна́дцать. */
export function readTime(hour: number, minute: number): string[] {
  // One o'clock is час alone.
  const hours = hour === 1 ? ['час', 'оди́н час'] : [`${UNITS[hour]} ${counted(hour, HOURS)}`];
  if (minute === 0) return [...hours, ...hours.map((h) => `${h} ро́вно`)];
  const minutes = `${readNumber(minute, true)} ${counted(minute, MINUTES)}`;
  const next = OF_HOUR[(hour % 12) + 1]!;
  return [
    ...hours.map((h) => `${h} ${minutes}`),
    `${UNITS[hour]} ${readNumber(minute)}`,
    ...(minute === 30 ? [`полови́на ${next}`, `полтре́тьего`].slice(0, hour === 2 ? 2 : 1) : []),
    ...(minute === 15 ? [`че́тверть ${next}`] : []),
    ...(minute === 45 ? [`без че́тверти ${UNITS[(hour % 12) + 1]}`] : []),
  ];
}

const DAYS = ['', 'пе́рвое', 'второ́е', 'тре́тье', 'четвёртое', 'пя́тое', 'шесто́е', 'седьмо́е', 'восьмо́е', 'девя́тое', 'деся́тое', 'оди́ннадцатое', 'двена́дцатое', 'трина́дцатое', 'четы́рнадцатое', 'пятна́дцатое', 'шестна́дцатое', 'семна́дцатое', 'восемна́дцатое', 'девятна́дцатое', 'двадца́тое']; // prettier-ignore
const MONTHS = ['января́', 'февраля́', 'ма́рта', 'апре́ля', 'ма́я', 'ию́ня', 'ию́ля', 'а́вгуста', 'сентября́', 'октября́', 'ноября́', 'декабря́']; // prettier-ignore
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']; // prettier-ignore
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** A date: the day in the neuter, the month in the genitive: пе́рвое ма́я. */
export function readDate(month: number, day: number): string {
  const said =
    day <= 20
      ? DAYS[day]!
      : day === 30
        ? 'тридца́тое'
        : `${TENS[Math.floor(day / 10)]} ${DAYS[day % 10]}`;
  return `${said} ${MONTHS[month - 1]}`;
}

const between = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;

const russian = (texts: readonly string[]) =>
  [...new Set(texts)].map((text) => ({
    text,
    tiles: [{ surface: text, base: withoutStress(text), reading: text }],
  }));

/** EX-04: typed in words. */
function typed(prompt: string, answers: readonly string[]): Exercise {
  const payload: TypedAnswerPayload = {
    prompt,
    answerLanguage: 'target',
    accept: russian(answers),
  };
  return { type: TYPED_ANSWER_TYPE, payload };
}

/** EX-08: heard, and typed in words or in digits. The value is no item, so its clip is the session's. */
function heard(written: readonly string[], answers: readonly string[]): Exercise {
  const digits = written.flatMap((w) => [w, w.replace(/(\d) (?=\d)/g, '$1')]);
  const payload: DictationPayload = {
    prompt: 'Type what you hear, in words or in digits.',
    audio: { text: withoutStress(answers[0]!), reading: answers[0]! },
    accept: russian([...answers, ...digits]),
  };
  return { type: DICTATION_TYPE, payload };
}

const clock = (hour: number, minute: number) => `${hour}:${String(minute).padStart(2, '0')}`;

/** A sub-skill: its FR-041 teaching card and the two exercises that use it. */
interface Topic {
  card: TeachingCardFields;
  exercise(listen: boolean): Exercise;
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
      'чи́сла',
      'Numbers: said one after another, with no “and”; 1,000 is feminine, so две ты́сячи',
      [21, 45, 100, 128, 500, 2000, 2350].map((n) => `${grouped(n)} ${readNumber(n)}`),
    ),
    exercise(listen) {
      const n = pick([between(11, 99), between(101, 999), between(1001, 99_999)]);
      return listen
        ? heard([grouped(n)], alsoNumber(n))
        : typed(`Write ${grouped(n)} in words`, alsoNumber(n));
    },
  },
  {
    card: card(
      'це́ны',
      'Prices: рубль after 1, рубля́ after 2, 3 and 4, рубле́й after the rest and after 11 to 14',
      [1, 32, 100, 250].map((n) => `${n} ₽ ${readPrice(n)}`),
    ),
    exercise(listen) {
      const n = pick([between(1, 99), between(100, 999), between(10, 99) * 100]);
      const said = alsoNumber(n).map((words) => `${words} ${counted(n, RUBLES)}`);
      return listen
        ? heard([`${grouped(n)} ₽`, `${grouped(n)} ${counted(n, RUBLES)}`], said)
        : typed(`Write ${grouped(n)} ₽ (rubles) in words`, said);
    },
  },
  {
    card: card(
      'вре́мя',
      'Clock times: час, часа́ or часо́в, then the minutes; half past one is полови́на второ́го, half of the second hour',
      ([[1, 0], [2, 15], [5, 20], [6, 30]] as const).map(([h, m]) => `${clock(h, m)} ${readTime(h, m)[0]}`), // prettier-ignore
    ),
    exercise(listen) {
      const [hour, minute] = [between(1, 12), pick([0, 15, 30, 45, between(1, 59)])];
      const said = readTime(hour, minute);
      return listen
        ? heard([clock(hour, minute)], said)
        : typed(`What time is it? ${clock(hour, minute)} (in words)`, said);
    },
  },
  {
    card: card(
      'да́та',
      'Dates: the day as first, second…, ending in -ое, then the month in the genitive',
      ([[1, 1], [5, 9], [12, 25]] as const).map(([m, d]) => `${MONTH_NAMES[m - 1]} ${d} ${readDate(m, d)}`), // prettier-ignore
    ),
    exercise(listen) {
      const month = between(1, 12);
      const day = between(1, MONTH_DAYS[month - 1]!);
      const said = [readDate(month, day)];
      return listen
        ? heard([`${day} ${withoutStress(MONTHS[month - 1]!)}`], said)
        : typed(`Write “${MONTH_NAMES[month - 1]} ${day}” in Russian, in words`, said);
    },
  },
];

export const numbersMode: PracticeMode = {
  id: 'numbers-time',
  title: 'Numbers, prices, times and dates',
  description:
    'Write and understand numbers, prices, clock times and dates: два́дцать два, сто рубле́й, три часа́.',
  recommendedFrom: { levelCode: 'A1', unit: 10 },
  generate: (count) => {
    // FR-041: at most 3 sub-skills a session, so a beyond session shows at most 3 cards.
    const pool = shuffle(TOPICS).slice(0, 3);
    const drawn = drawWithoutRepeats(
      count,
      () => {
        const topic = pick(pool);
        return { topic, exercise: topic.exercise(Math.random() < 0.5) };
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
