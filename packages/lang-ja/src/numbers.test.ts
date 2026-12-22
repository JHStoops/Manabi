import type { TeachingCardFields } from '@manabi/core';
import type { DictationPayload, Exercise } from '@manabi/core';
import { getExerciseType, gradeResponse } from '@manabi/core';
import { questionKey } from './generators';
import japanese from './index';
import {
  dateReadings,
  dayReadings,
  hourReadings,
  minuteReadings,
  monthReading,
  numbersMode,
  priceReading,
  readNumber,
  timeReadings,
} from './numbers';

// #292, FR-247: Japanese numbers, prices, times and dates.

describe('readNumber', () => {
  it.each([
    [1, 'いち'],
    [10, 'じゅう'],
    [11, 'じゅういち'],
    [20, 'にじゅう'],
    [99, 'きゅうじゅうきゅう'],
    [100, 'ひゃく'],
    [300, 'さんびゃく'],
    [600, 'ろっぴゃく'],
    [800, 'はっぴゃく'],
    [1000, 'せん'],
    [3000, 'さんぜん'],
    [8000, 'はっせん'],
    [1280, 'せんにひゃくはちじゅう'],
    [3600, 'さんぜんろっぴゃく'],
    [10_000, 'いちまん'],
    [10_800, 'いちまんはっぴゃく'],
    [120_000, 'じゅうにまん'],
    [36_000_000, 'さんぜんろっぴゃくまん'],
    [10_000_000, 'いっせんまん'],
    [
      99_999_999,
      'きゅうせんきゅうひゃくきゅうじゅうきゅうまんきゅうせんきゅうひゃくきゅうじゅうきゅう',
    ],
    [0, 'ゼロ'],
  ])('reads %i as %s', (n, kana) => {
    expect(readNumber(n)).toBe(kana);
  });

  it('rejects numbers out of range and non-integers', () => {
    for (const n of [-1, 100_000_000, 1.5, NaN]) expect(() => readNumber(n)).toThrow(RangeError);
  });

  it('gives a non-empty reading for the whole range sampled', () => {
    for (let n = 0; n <= 99_999_999; n += 9973) expect(readNumber(n)).not.toBe('');
  });
});

describe('priceReading', () => {
  it('adds えん and reads a final 4 as よ', () => {
    expect(priceReading(1280)).toBe('せんにひゃくはちじゅうえん');
    expect(priceReading(4)).toBe('よえん');
    expect(priceReading(14)).toBe('じゅうよえん');
    expect(priceReading(40)).toBe('よんじゅうえん');
    expect(priceReading(500)).toBe('ごひゃくえん');
  });
});

describe('times', () => {
  it('reads the irregular hours', () => {
    expect(hourReadings(4)).toEqual(['よじ']);
    expect(hourReadings(7)).toEqual(['しちじ', 'ななじ']);
    expect(hourReadings(9)).toEqual(['くじ']);
    expect(hourReadings(12)).toEqual(['じゅうにじ']);
  });

  it('reads minutes with ふん and ぷん', () => {
    expect(minuteReadings(1)).toEqual(['いっぷん']);
    expect(minuteReadings(2)).toEqual(['にふん']);
    expect(minuteReadings(3)).toEqual(['さんぷん']);
    expect(minuteReadings(4)).toEqual(['よんぷん', 'よんふん']);
    expect(minuteReadings(6)).toEqual(['ろっぷん']);
    expect(minuteReadings(7)).toEqual(['ななふん', 'しちふん']);
    expect(minuteReadings(8)).toEqual(['はっぷん', 'はちふん']);
    expect(minuteReadings(10)).toEqual(['じゅっぷん', 'じっぷん']);
    expect(minuteReadings(20)).toEqual(['にじゅっぷん', 'にじっぷん']);
    expect(minuteReadings(14)).toEqual(['じゅうよんぷん', 'じゅうよんふん']);
    expect(minuteReadings(23)).toEqual(['にじゅうさんぷん']);
    expect(minuteReadings(11)).toEqual(['じゅういっぷん']);
    expect(minuteReadings(59)).toEqual(['ごじゅうきゅうふん']);
  });

  it('reads whole times with 午前/午後, 半 and 分', () => {
    expect(timeReadings(3, 0, true)).toEqual(['ごごさんじ']);
    expect(timeReadings(9, 0, false)).toEqual(['ごぜんくじ']);
    expect(timeReadings(7, 0, true)).toEqual(['ごごしちじ', 'ごごななじ']);
    expect(timeReadings(3, 30, true)).toEqual(
      expect.arrayContaining([
        'ごごさんじはん',
        'ごごさんじさんじゅっぷん',
        'ごごさんじさんじっぷん',
      ]),
    );
    expect(timeReadings(4, 15, false)).toEqual(['ごぜんよじじゅうごふん']);
    expect(timeReadings(7, 6, true)).toEqual(['ごごしちじろっぷん', 'ごごななじろっぷん']);
    expect(timeReadings(7, 7, true)).toContain('ごごしちじしちふん');
  });
});

describe('dates', () => {
  it('reads every month, with しがつ, しちがつ and くがつ', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(monthReading)).toEqual([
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
    ]);
  });

  it('reads the irregular days', () => {
    const irregular: Record<number, string> = {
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
    for (const [d, r] of Object.entries(irregular)) expect(dayReadings(Number(d))).toEqual([r]);
  });

  it('reads every day 1 to 31 and the regular days as the number + にち', () => {
    for (let d = 1; d <= 31; d++) {
      const r = dayReadings(d);
      expect(r.length).toBeGreaterThan(0);
      for (const x of r) expect(x).toMatch(/^[ぁ-ん]+$/);
    }
    expect(dayReadings(11)).toEqual(['じゅういちにち']);
    expect(dayReadings(12)).toEqual(['じゅうににち']);
    expect(dayReadings(13)).toEqual(['じゅうさんにち']);
    expect(dayReadings(15)).toEqual(['じゅうごにち']);
    expect(dayReadings(16)).toEqual(['じゅうろくにち']);
    expect(dayReadings(17)).toEqual(['じゅうしちにち']);
    expect(dayReadings(18)).toEqual(['じゅうはちにち']);
    expect(dayReadings(19)).toEqual(['じゅうくにち', 'じゅうきゅうにち']);
    expect(dayReadings(21)).toEqual(['にじゅういちにち']);
    expect(dayReadings(27)).toEqual(['にじゅうしちにち']);
    expect(dayReadings(29)).toEqual(['にじゅうくにち', 'にじゅうきゅうにち']);
    expect(dayReadings(30)).toEqual(['さんじゅうにち']);
    expect(dayReadings(31)).toEqual(['さんじゅういちにち']);
  });

  it('reads a date as month then day', () => {
    expect(dateReadings(4, 8)).toEqual(['しがつようか']);
    expect(dateReadings(9, 19)).toEqual(['くがつじゅうくにち', 'くがつじゅうきゅうにち']);
  });
});

describe('numbers practice mode', () => {
  type Pay = {
    prompt: string;
    options?: { text: string }[];
    correct?: number;
    accept?: { text: string }[];
  };
  const rightAnswer = (e: Exercise): unknown => {
    const p = e.payload as Pay;
    return e.type === 'choice' ? p.correct : p.accept![0]!.text;
  };
  const exercises = Array.from({ length: 200 }, () => numbersMode.generate(10).exercises).flat();

  it('is listed by the plugin with a recommended place on the path', () => {
    expect(japanese.practiceModes).toContain(numbersMode);
    expect(numbersMode.id).toBe('numbers-time');
    expect(numbersMode.recommendedFrom).toEqual({ levelCode: 'N5', unit: 19 });
  });

  it('generates the number asked for, valid for their schema and right on their own answer', () => {
    expect(numbersMode.generate(10).exercises).toHaveLength(10);
    expect(numbersMode.generate(0)).toEqual({ exercises: [], cards: [] });
    for (const e of exercises) {
      getExerciseType(e.type).payloadSchema.parse(e.payload);
      expect(gradeResponse(e, { attempts: [rightAnswer(e)] }, japanese)).toEqual({
        result: 'correct',
      });
    }
  });

  it('asks every kind of question', () => {
    const prompts = exercises.map((e) => (e.payload as Pay).prompt);
    expect(new Set(exercises.map((e) => e.type))).toEqual(
      new Set(['choice', 'typed_answer', 'dictation']),
    );
    expect(prompts.some((p) => /^Read \d+月\d+日/.test(p))).toBe(true);
    expect(prompts.some((p) => /^Read [\d,]+$/.test(p))).toBe(true);
    expect(prompts.some((p) => /^Say "\d+:\d\d (am|pm)"/.test(p))).toBe(true);
    expect(prompts.some((p) => /^Say "[A-Z][a-z]+ \d+"/.test(p))).toBe(true);
    expect(prompts.some((p) => /^Say "[A-Z][a-z]+day"/.test(p))).toBe(true);
    expect(prompts.some((p) => /^How do you read \d+分\?/.test(p))).toBe(true);
    expect(prompts.some((p) => /^How do you read \d+日/.test(p))).toBe(true);
  });

  it('accepts kana and kanji or numeral forms where offered', () => {
    const accepts = (re: RegExp) =>
      exercises
        .filter((e) => re.test((e.payload as Pay).prompt))
        .map((e) => (e.payload as Pay).accept!.map((a) => a.text));
    const clocks = accepts(/^Say "\d+:\d\d (am|pm)"/);
    expect(clocks.length).toBeGreaterThan(0);
    for (const a of clocks) {
      expect(a.some((t) => /^午[前後]\d+時/.test(t))).toBe(true);
      expect(a.some((t) => /^ご[ぜご]/.test(t))).toBe(true);
    }
    const half = clocks.find((a) => a.some((t) => t.endsWith('時半')))!;
    expect(half.some((t) => t.endsWith('時30分'))).toBe(true);
    const dates = accepts(/^Say "[A-Z][a-z]+ \d+"/);
    for (const a of dates) {
      expect(a.some((t) => /^\d+月\d+日$/.test(t))).toBe(true);
      expect(a.some((t) => /がつ/.test(t))).toBe(true);
    }
    const days = accepts(/^Say "[A-Z][a-z]+day"/);
    for (const a of days) expect(a).toHaveLength(2);
    expect(days.some((a) => a.includes('水曜日') && a.includes('すいようび'))).toBe(true);
    const e = exercises.find((x) => /^Say "\d+:\d\d/.test((x.payload as Pay).prompt))!;
    expect(gradeResponse(e, { attempts: [(e.payload as Pay).accept![0]!.text] }, japanese)).toEqual(
      {
        result: 'correct',
      },
    );
  });

  it('asks to type each kind of spoken value, in kana or as written (#394)', () => {
    const heard = exercises
      .filter((e) => e.type === 'dictation')
      .map((e) => ({ e, p: e.payload as unknown as DictationPayload }));
    const kinds: [RegExp, (text: string) => string[]][] = [
      [/^[\d,]+$/, (t) => [t, t.replaceAll(',', '')]],
      [/^¥/, (t) => [`${t.slice(1)}円`, `${t.slice(1).replaceAll(',', '')}円`]],
      [/^午[前後]\d+時/, (t) => [t, t.replace('半', '30分')]],
      [/^\d+月\d+日$/, (t) => [t]],
      [/曜日$/, (t) => [t]],
    ];
    for (const [re, written] of kinds) {
      const some = heard.filter(({ p }) => re.test(p.audio.text));
      expect(some.length).toBeGreaterThan(0);
      for (const { e, p } of some) {
        // What is spoken is kana (FR-136) and is an accepted answer, as is what is written.
        expect(p.audio.reading).toMatch(/^[ぁ-ん]+$/);
        for (const answer of [p.audio.reading, ...written(p.audio.text)]) {
          expect(gradeResponse(e, { attempts: [answer] }, japanese).result).toBe('correct');
        }
        expect(p.audio).not.toHaveProperty('itemId');
      }
    }
    // Numbers of 10,000 and up can be written with 万, and a digit off is wrong, not a typo.
    const big = heard.find(({ p }) => /^\d+,\d{3}$/.test(p.audio.text))!;
    const digits = big.p.audio.text.replaceAll(',', '');
    const off = digits.slice(0, -1) + ((Number(digits.at(-1)) + 1) % 10);
    expect(gradeResponse(big.e, { attempts: [off] }, japanese).result).toBe('wrong');
    const man = heard.find(({ p }) => p.accept.some((a) => /^\d+万\d*$/.test(a.text)))!;
    const written = man.p.accept.find((a) => /^\d+万\d*$/.test(a.text))!.text;
    const [high, low] = written.split('万');
    expect(Number(high) * 10_000 + Number(low)).toBe(Number(man.p.audio.text.replaceAll(',', '')));
  });

  it('offers the right reading among four different options', () => {
    const choices = exercises.filter((e) => e.type === 'choice');
    expect(choices.length).toBeGreaterThan(0);
    for (const e of choices) {
      const { options, correct, prompt } = e.payload as Pay;
      const texts = options!.map((o) => o.text);
      expect(texts).toHaveLength(4);
      expect(new Set(texts).size).toBe(4);
      const right = texts[correct!]!;
      const m = /^How do you read (\d+)分\?/.exec(prompt);
      if (m) expect(minuteReadings(Number(m[1]))).toContain(right);
      const d = /^How do you read (\d+)日/.exec(prompt);
      if (d) expect(dayReadings(Number(d[1]))).toEqual([right]);
    }
  });

  it('never offers a correct alternative reading of a minute as a wrong choice', () => {
    for (const e of exercises.filter((x) => x.type === 'choice')) {
      const { options, correct, prompt } = e.payload as Pay;
      const m = /^How do you read (\d+)分\?/.exec(prompt);
      if (!m) continue;
      const wrong = options!.filter((_, i) => i !== correct).map((o) => o.text);
      for (const w of wrong) expect(minuteReadings(Number(m[1]))).not.toContain(w);
    }
  });

  it('uses at most 3 sub-skills a session, with one distinct card each', () => {
    for (let i = 0; i < 50; i++) {
      const { cards } = numbersMode.generate(10);
      expect(cards.length).toBeGreaterThan(0);
      expect(cards.length).toBeLessThanOrEqual(3);
      expect(new Set(cards.map((c) => c.term)).size).toBe(cards.length);
      for (const c of cards) {
        expect(c.reading).toBeTruthy();
        expect(c.meaning).toBeTruthy();
        expect(c.spoken).toBeTruthy();
      }
    }
  });

  const acceptOf = (e: Exercise) => (e.payload as Pay).accept!.map((a) => a.text);
  const typedFor = (re: RegExp) => exercises.filter((e) => re.test((e.payload as Pay).prompt));
  const parseNum = (prompt: string) => Number(/[\d,]+/.exec(prompt)![0].replaceAll(',', ''));

  it('draws numbers up to 99,990,000 with more than 2 significant digits', () => {
    const ns = typedFor(/^Read [\d,]+$/).map((e) => parseNum((e.payload as Pay).prompt));
    expect(ns.length).toBeGreaterThan(0);
    for (const n of ns) {
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(99_990_000);
    }
    expect(ns.some((n) => /^\d{3}/.test(String(n).replace(/0+$/, '')))).toBe(true);
    expect(ns.some((n) => n > 1_000_000)).toBe(true);
  });

  it('draws prices from 1 to 999,900 with more than 2 significant digits', () => {
    const ps = typedFor(/^Read ¥/).map((e) => parseNum((e.payload as Pay).prompt));
    expect(ps.length).toBeGreaterThan(0);
    for (const n of ps) {
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(999_900);
    }
    expect(ps.some((n) => /^\d{3}/.test(String(n).replace(/0+$/, '')))).toBe(true);
    expect(ps.some((n) => n > 99_999)).toBe(true);
  });

  it('accepts いっせんまん and せんまん for 1000万, and checks the number it asks', () => {
    for (const e of typedFor(/^Read [\d,]+$/)) {
      const n = parseNum((e.payload as Pay).prompt);
      expect(acceptOf(e)[0]).toBe(readNumber(n));
      if (
        n % 10_000 === 0 &&
        Math.floor(n / 10_000) % 10_000 >= 1000 &&
        Math.floor(n / 10_000) < 2000
      )
        expect(acceptOf(e)).toContain(readNumber(n).replace(/^いっせん/, 'せん'));
    }
    const ten = typedFor(/^Read [\d,]+$/).find(
      (e) => (e.payload as Pay).prompt === 'Read 10,000,000',
    );
    if (ten) expect(acceptOf(ten)).toEqual(['いっせんまん', 'せんまん']);
    const e: Exercise = {
      type: 'typed_answer',
      payload: {
        prompt: 'Read 10,000,000',
        answerLanguage: 'target',
        accept: ['いっせんまん', 'せんまん'].map((text) => ({ text, tiles: [] })),
      },
    };
    expect(gradeResponse(e, { attempts: ['せんまん'] }, japanese).result).toBe('correct');
  });

  it('rejects wrong typed answers', () => {
    const wrongFor = (re: RegExp, wrong: (accept: string[], prompt: string) => string) => {
      const es = typedFor(re);
      expect(es.length).toBeGreaterThan(0);
      for (const e of es) {
        const w = wrong(acceptOf(e), (e.payload as Pay).prompt);
        expect(acceptOf(e)).not.toContain(w);
        expect(gradeResponse(e, { attempts: [w] }, japanese).result).toBe('wrong');
      }
    };
    wrongFor(/^Read ¥/, (a) => a[0]!.replace('えん', 'ええん'));
    wrongFor(/^Read ¥/, () => 'ごひゃくえん'.replace('ご', 'ろく') + 'x');
    wrongFor(/^Read [\d,]+$/, (a) => a[0]! + 'まん');
    wrongFor(/^Read \d+月/, () => 'ようか');
    wrongFor(/^Read 午/, () => 'ごごよっか');
    wrongFor(/^Say "[A-Z][a-z]+ \d+"/, () => 'よっか');
    // The exact distractors a learner might type for 6分 and 8日.
    expect(minuteReadings(6)).not.toContain('ろくふん');
    expect(dayReadings(8)).not.toContain('よっか');
    const six: Exercise = {
      type: 'typed_answer',
      payload: {
        prompt: 'Read 6分',
        answerLanguage: 'target',
        accept: minuteReadings(6).map((text) => ({ text, tiles: [] })),
      },
    };
    expect(gradeResponse(six, { attempts: ['ろくふん'] }, japanese).result).toBe('wrong');
    const eight: Exercise = {
      type: 'typed_answer',
      payload: {
        prompt: 'Read 8日',
        answerLanguage: 'target',
        accept: dayReadings(8).map((text) => ({ text, tiles: [] })),
      },
    };
    expect(gradeResponse(eight, { attempts: ['よっか'] }, japanese).result).toBe('wrong');
    expect(gradeResponse(eight, { attempts: ['ようか'] }, japanese).result).toBe('correct');
    expect(priceReading(1280)).not.toBe(priceReading(1230));
  });

  it('teaches the sound changes on the cards', () => {
    const terms = new Map<string, TeachingCardFields>();
    for (let i = 0; i < 200; i++)
      for (const c of numbersMode.generate(10).cards) terms.set(c.term, c);
    expect([...terms.keys()].sort()).toEqual(
      ['円', '時・分', '曜日', '月・日', '百・千・万'].sort(),
    );
    expect(terms.get('百・千・万')!.reading).toContain('300 さんびゃく');
    expect(terms.get('円')!.reading).toContain('¥4 よえん');
    expect(terms.get('月・日')!.reading).toContain('8日 ようか');
  });
});

describe('numbers session repeats (FR-246)', () => {
  it('does not repeat a question in a session', () => {
    for (let i = 0; i < 100; i++) {
      const keys = numbersMode.generate(5).exercises.map(questionKey);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});
