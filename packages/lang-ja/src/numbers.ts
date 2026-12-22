import type {
  ChoicePayload,
  DictationPayload,
  Exercise,
  PracticeMode,
  TeachingCardFields,
  TypedAnswerPayload,
} from '@manabi/core';
import { DICTATION_TYPE } from '@manabi/core';
import { drawDistinct, questionKey, shuffled } from './generators';

// #292, FR-247: numbers, prices, times and dates, a Japanese practice mode (FR-246). Readings are
// Japanese knowledge, so they live here, not in core, api or web. Readings with variants list the
// usual one first.

const DIGITS = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'];
const HUNDREDS = [
  '',
  'ひゃく',
  'にひゃく',
  'さんびゃく',
  'よんひゃく',
  'ごひゃく',
  'ろっぴゃく',
  'ななひゃく',
  'はっぴゃく',
  'きゅうひゃく',
];
const THOUSANDS = [
  '',
  'せん',
  'にせん',
  'さんぜん',
  'よんせん',
  'ごせん',
  'ろくせん',
  'ななせん',
  'はっせん',
  'きゅうせん',
];

/** 0 to 9999; `ofMan`: the group before 万, where 1000 is いっせん (一千万 いっせんまん). */
function underMan(n: number, ofMan: boolean): string {
  const [t, h, ten, one] = [
    Math.floor(n / 1000),
    Math.floor(n / 100) % 10,
    Math.floor(n / 10) % 10,
    n % 10,
  ];
  const tens = ten === 0 ? '' : (ten === 1 ? '' : DIGITS[ten]) + 'じゅう';
  return (ofMan && t === 1 ? 'いっせん' : THOUSANDS[t]!) + HUNDREDS[h]! + tens + DIGITS[one]!;
}

/**
 * The kana reading of a whole number from 0 to 99,999,999, grouped by 万 (3600 さんぜんろっぴゃく,
 * 120000 じゅうにまん). 0 is ゼロ (also read れい; the exercises never ask for 0). 4, 7 and 9
 * are read よん, なな and きゅう. shortcut: the rarer し, しち and く readings of plain numbers are not accepted;
 * add them if learners report correct answers marked wrong.
 */
export function readNumber(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 99_999_999) throw new RangeError(`No reading for ${n}`);
  if (n === 0) return 'ゼロ';
  const man = Math.floor(n / 10_000);
  return (man > 0 ? underMan(man, true) + 'まん' : '') + underMan(n % 10_000, false);
}

/** A price in yen: ¥1,280 せんにひゃくはちじゅうえん; a final 4 is よ (4円 よえん). */
export const priceReading = (yen: number) => readNumber(yen).replace(/よん$/, 'よ') + 'えん';

const HOURS = [
  '',
  'いちじ',
  'にじ',
  'さんじ',
  'よじ',
  'ごじ',
  'ろくじ',
  'しちじ/ななじ',
  'はちじ',
  'くじ',
  'じゅうじ',
  'じゅういちじ',
  'じゅうにじ',
];
const MINUTE_ONES = [
  '',
  'いっぷん',
  'にふん',
  'さんぷん',
  'よんぷん/よんふん',
  'ごふん',
  'ろっぷん',
  'ななふん/しちふん',
  'はっぷん/はちふん',
  'きゅうふん',
];

/** The readings of an hour from 1 to 12 with 時: 4時 よじ, 7時 しちじ/ななじ, 9時 くじ. */
export const hourReadings = (hour: number): string[] => HOURS[hour]!.split('/');

/** The readings of 1 to 59 分: 6分 ろっぷん, 20分 にじゅっぷん/にじっぷん, 23分 にじゅうさんぷん. */
export function minuteReadings(minute: number): string[] {
  const [ten, one] = [Math.floor(minute / 10), minute % 10];
  const lead = ten > 1 ? DIGITS[ten]! : '';
  if (one === 0) return [lead + 'じゅっぷん', lead + 'じっぷん'];
  return MINUTE_ONES[one]!.split('/').map((r) => (ten > 0 ? lead + 'じゅう' : '') + r);
}

/** Every pairing of the parts' readings, in order: combine(['a', 'b'], ['c']) → ['ac', 'bc']. */
const combine = (...parts: string[][]) =>
  parts.reduce((acc, part) => acc.flatMap((a) => part.map((b) => a + b)), ['']);

/** The readings of a clock time with 午前/午後; minute 0 is on the hour and 30 is 半 or 30分. */
export function timeReadings(hour: number, minute: number, pm: boolean): string[] {
  const minutes =
    minute === 0 ? [''] : minute === 30 ? ['はん', ...minuteReadings(30)] : minuteReadings(minute);
  return combine([pm ? 'ごご' : 'ごぜん'], hourReadings(hour), minutes);
}

const MONTHS = [
  '',
  'いちがつ',
  'にがつ',
  'さんがつ',
  'しがつ',
  'ごがつ',
  'ろくがつ',
  'しちがつ',
  'はちがつ',
  'くがつ',
  'じゅうがつ',
  'じゅういちがつ',
  'じゅうにがつ',
];
const MONTH_NAMES =
  'January February March April May June July August September October November December'.split(
    ' ',
  );
const MONTH_DAYS = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** Days of the month whose reading is not the number + にち. */
const IRREGULAR_DAYS: Record<number, string> = {
  1: 'ついたち',
  2: 'ふつか',
  3: 'みっか',
  4: 'よっか',
  5: 'いつか',
  6: 'むいか',
  7: 'なのか',
  8: 'ようか',
  9: 'ここのか',
  10: 'とおか',
  14: 'じゅうよっか',
  20: 'はつか',
  24: 'にじゅうよっか',
};

/** The reading of a month from 1 to 12 with 月: 4月 しがつ, 7月 しちがつ, 9月 くがつ. */
export const monthReading = (month: number) => MONTHS[month]!;

/** The readings of a day of the month from 1 to 31 with 日: 8日 ようか, 19日 じゅうくにち. */
export function dayReadings(day: number): string[] {
  const irregular = IRREGULAR_DAYS[day];
  if (irregular) return [irregular];
  const ones = day % 10;
  const tens = readNumber(day - ones);
  // 7 and 9 take しち and く before にち; じゅうきゅうにち is also heard.
  if (ones === 7) return [tens + 'しちにち'];
  if (ones === 9) return [tens + 'くにち', tens + 'きゅうにち'];
  return [readNumber(day) + 'にち'];
}

/** The readings of a date: 4月8日 しがつようか. */
export const dateReadings = (month: number, day: number) =>
  combine([monthReading(month)], dayReadings(day));

/** 曜日 with its kana and English name, Monday first. */
const WEEKDAYS = [
  ['月', 'げつ', 'Monday'],
  ['火', 'か', 'Tuesday'],
  ['水', 'すい', 'Wednesday'],
  ['木', 'もく', 'Thursday'],
  ['金', 'きん', 'Friday'],
  ['土', 'ど', 'Saturday'],
  ['日', 'にち', 'Sunday'],
] as const;

const randInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;
const grouped = (n: number) => n.toLocaleString('en-US');
const typed = (prompt: string, answers: readonly string[]): Exercise => {
  const accept = answers.map((text) => ({ text, tiles: [] }));
  const payload: TypedAnswerPayload = { prompt, answerLanguage: 'target', accept };
  return { type: 'typed_answer', payload };
};
/** EX-01: the correct reading against three near-misses. */
const choice = (prompt: string, correct: string, wrong: readonly string[]): Exercise => {
  const options = shuffled([correct, ...wrong.slice(0, 3)]);
  const payload: ChoicePayload = {
    prompt,
    options: options.map((text) => ({ text })),
    correct: options.indexOf(correct),
  };
  return { type: 'choice', payload };
};

/**
 * EX-08 (#394): hear a value and type it in kana or as it is written. The value is no item, so its
 * clip is the session's (`sessionClip`). The first reading is the one spoken and the one shown as the answer.
 */
const heard = (written: readonly string[], readings: readonly string[]): Exercise => {
  const payload: DictationPayload = {
    prompt: 'Type what you hear, in kana or in numbers.',
    audio: { text: written[0]!, reading: readings[0]! },
    accept: [...readings, ...written].map((text) => ({ text, tiles: [] })),
  };
  return { type: DICTATION_TYPE, payload };
};

// Value ranges: up to 4 significant digits (3,680, 12,500, 47,000,000) hit the sound changes and
// stay within 99,999,999; prices run from ¥1 to ¥999,900 (¥1,280).
const number = () => randInt(1, 9999) * 10 ** randInt(0, 4);
const price = () => randInt(1, 9999) * pick([1, 10, 100]);
// 12 is left out: whether noon is 午前12時 or 午後0時 confuses even native speakers.
const time = () => ({
  hour: randInt(1, 11),
  minute: pick([0, 30, randInt(1, 59)]),
  pm: Math.random() < 0.5,
});
const date = () => {
  const month = randInt(1, 12);
  return { month, day: randInt(1, MONTH_DAYS[month]!) };
};
const timeWritten = (hour: number, minute: number, pm: boolean) => {
  const base = `${pm ? '午後' : '午前'}${hour}時`;
  if (minute === 0) return [base];
  return minute === 30 ? [`${base}半`, `${base}30分`] : [`${base}${minute}分`];
};

/** A number's readings: 1000万 and the like have いっせん or せん before まん. */
const numberReadings = (n: number) => {
  const reading = readNumber(n);
  return [reading, reading.replace(/^いっせん/, 'せん')];
};
/** 12,500 and 1万2500; checking ignores the comma. */
const numberWritten = (n: number) => [
  grouped(n),
  ...(n >= 10_000 ? [`${Math.floor(n / 10_000)}万${n % 10_000 || ''}`] : []),
];

/** EX-04: "Read 3,600" → さんぜんろっぴゃく. */
function readNumberEx(): Exercise {
  const n = number();
  return typed(`Read ${grouped(n)}`, numberReadings(n));
}

/** EX-08: hear さんぜんろっぴゃく → 3,600 or the kana. */
function hearNumber(): Exercise {
  const n = number();
  return heard(numberWritten(n), numberReadings(n));
}

/** EX-04: "Read ¥1,280" → せんにひゃくはちじゅうえん. */
function readPrice(): Exercise {
  const yen = price();
  return typed(`Read ¥${grouped(yen)}`, [priceReading(yen)]);
}

/** EX-08: hear せんにひゃくはちじゅうえん → ¥1,280, 1280円 or the kana. */
function hearPrice(): Exercise {
  const yen = price();
  return heard(
    [`¥${grouped(yen)}`, ...numberWritten(yen).map((n) => `${n}円`)],
    [priceReading(yen)],
  );
}

/** EX-04: "Read 午後3時半" → ごごさんじはん. */
function readTime(): Exercise {
  const { hour, minute, pm } = time();
  return typed(`Read ${timeWritten(hour, minute, pm)[0]}`, timeReadings(hour, minute, pm));
}

/** EX-04: "3:30 pm" → 午後3時半, 午後3時30分 or the kana. */
function writeTime(): Exercise {
  const { hour, minute, pm } = time();
  const clock = `${hour}:${String(minute).padStart(2, '0')} ${pm ? 'pm' : 'am'}`;
  return typed(`Say "${clock}" in Japanese`, [
    ...timeWritten(hour, minute, pm),
    ...timeReadings(hour, minute, pm),
  ]);
}

/** EX-08: hear ごごさんじはん → 午後3時半, 午後3時30分 or the kana. */
function hearTime(): Exercise {
  const { hour, minute, pm } = time();
  return heard(timeWritten(hour, minute, pm), timeReadings(hour, minute, pm));
}

/** EX-01: "How do you read 6分?" ろっぷん against ろくふん, ろくぷん, ろっふん and the like. */
function chooseMinute(): Exercise {
  const minute = pick([1, 3, 4, 6, 7, 8, 9, 10]);
  const right = minuteReadings(minute);
  const plain = readNumber(minute);
  const stem = plain.slice(0, -1) + 'っ';
  const wrong = [plain + 'ふん', plain + 'ぷん', plain + 'ぶん', stem + 'ふん', stem + 'ぷん'];
  return choice(
    `How do you read ${minute}分?`,
    right[0]!,
    shuffled([...new Set(wrong)].filter((w) => !right.includes(w))),
  );
}

/** EX-04: "Read 4月8日" → しがつようか. */
function readDate(): Exercise {
  const { month, day } = date();
  return typed(`Read ${month}月${day}日`, dateReadings(month, day));
}

/** EX-04: "April 8" → 4月8日 or しがつようか. */
function writeDate(): Exercise {
  const { month, day } = date();
  return typed(`Say "${MONTH_NAMES[month - 1]} ${day}" in Japanese`, [
    `${month}月${day}日`,
    ...dateReadings(month, day),
  ]);
}

/** EX-08: hear しがつようか → 4月8日 or the kana. */
function hearDate(): Exercise {
  const { month, day } = date();
  return heard([`${month}月${day}日`], dateReadings(month, day));
}

/** Days easily mixed up: よっか and ようか, みっか and むいか, ふつか and はつか. */
const NEAR_DAYS: Record<number, number> = {
  1: 10,
  2: 20,
  3: 6,
  4: 8,
  5: 4,
  6: 3,
  7: 8,
  8: 4,
  9: 10,
  10: 9,
  14: 24,
  20: 2,
  24: 14,
};

/** EX-01: "How do you read 8日?" ようか against よっか, はちにち and another irregular day. */
function chooseDay(): Exercise {
  const day = pick(Object.keys(IRREGULAR_DAYS).map(Number));
  const right = IRREGULAR_DAYS[day]!;
  // The number + にち: wrong for every irregular day but 1, whose いちにち is "one day".
  const regular = day === 1 ? [] : [readNumber(day) + 'にち'];
  const others = shuffled(Object.values(IRREGULAR_DAYS).filter((r) => r !== right));
  const wrong = [IRREGULAR_DAYS[NEAR_DAYS[day]!]!, ...regular, ...others];
  return choice(`How do you read ${day}日 (a date)?`, right, [...new Set(wrong)]);
}

/** EX-04: "Read 水曜日" → すいようび. */
function readWeekday(): Exercise {
  const [kanji, kana] = pick(WEEKDAYS);
  return typed(`Read ${kanji}曜日`, [`${kana}ようび`]);
}

/** EX-04: "Wednesday" → 水曜日 or すいようび. */
function writeWeekday(): Exercise {
  const [kanji, kana, english] = pick(WEEKDAYS);
  return typed(`Say "${english}" in Japanese`, [`${kanji}曜日`, `${kana}ようび`]);
}

/** EX-08: hear すいようび → 水曜日 or the kana. */
function hearWeekday(): Exercise {
  const [kanji, kana] = pick(WEEKDAYS);
  return heard([`${kanji}曜日`], [`${kana}ようび`]);
}

const list = (pairs: readonly (readonly [string, readonly string[]])[]) =>
  pairs.map(([written, readings]) => `${written} ${readings.join('/')}`).join('、');
const spoken = (pairs: readonly (readonly [string, readonly string[]])[]) =>
  pairs.map(([, readings]) => readings[0]).join('、');
const card = (
  term: string,
  meaning: string,
  pairs: readonly (readonly [string, readonly string[]])[],
): TeachingCardFields => ({ term, reading: list(pairs), meaning, spoken: spoken(pairs) });

const BIG = [300, 600, 800, 1000, 3000, 8000, 10_000, 10_000_000];
const DAY_CARD = Object.entries(IRREGULAR_DAYS).map(([d, r]) => [`${d}日`, [r]] as const);

/** A sub-skill: its FR-041 teaching card and the exercises that use it. */
interface Topic {
  card: TeachingCardFields;
  exercises: readonly (() => Exercise)[];
}

const TOPICS: readonly Topic[] = [
  {
    card: card(
      '百・千・万',
      'Hundreds, thousands and 万 (ten thousand): big numbers group by 万, so 120,000 is 12万',
      BIG.map((n) => [grouped(n), [readNumber(n)]]),
    ),
    exercises: [readNumberEx, hearNumber],
  },
  {
    card: card('円', 'Yen: the number, then えん; a final 4 is よ', [
      ['¥1,280', [priceReading(1280)]],
      ['¥4', [priceReading(4)]],
      ['¥14', [priceReading(14)]],
    ]),
    exercises: [readPrice, hearPrice],
  },
  {
    card: card(
      '時・分',
      'Clock times: 午前 (ごぜん) am, 午後 (ごご) pm, 半 (はん) half past; 分 is ふん or ぷん by the number',
      [
        ...[4, 7, 9].map((h) => [`${h}時`, hourReadings(h)] as const),
        ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20].map((m) => [`${m}分`, minuteReadings(m)] as const),
      ],
    ),
    exercises: [readTime, writeTime, chooseMinute, hearTime],
  },
  {
    card: card(
      '月・日',
      'Months, and days of the month: these days are irregular, the others are the number + にち',
      [...[4, 7, 9].map((m) => [`${m}月`, [monthReading(m)]] as const), ...DAY_CARD],
    ),
    exercises: [readDate, writeDate, chooseDay, hearDate],
  },
  {
    card: card(
      '曜日',
      'Days of the week, Monday to Sunday',
      WEEKDAYS.map(([kanji, kana]) => [`${kanji}曜日`, [`${kana}ようび`]]),
    ),
    exercises: [readWeekday, writeWeekday, hearWeekday],
  },
];

/** #292: numbers, prices, times and dates, a Japanese practice mode (FR-247, FR-246). */
export const numbersMode: PracticeMode = {
  id: 'numbers-time',
  title: 'Numbers, prices, times and dates',
  description:
    'Read and say numbers, prices, clock times and dates: さんびゃく, よじ, ろっぷん, ようか and more.',
  // The last N5 unit that teaches what this mode asks: dates, after numbers and times (#449).
  recommendedFrom: { levelCode: 'N5', unit: 19 },
  generate: (count) => {
    // FR-041: at most 3 sub-skills a session, so a beyond session shows at most 3 cards.
    const pool = shuffled(TOPICS).slice(0, 3);
    const drawn = drawDistinct(
      count,
      () => {
        const t = pick(pool);
        return { t, exercise: pick(t.exercises)() };
      },
      (d) => questionKey(d.exercise),
    );
    return {
      exercises: drawn.map((d) => d.exercise),
      cards: [...new Set(drawn.map((d) => d.t))].map((t) => t.card),
    };
  },
};
