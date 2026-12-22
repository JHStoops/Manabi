import type { Exercise } from '@manabi/core';
import { getExerciseType, gradeResponse } from '@manabi/core';
import { questionKey } from './generators';
import { COUNTS, counters, countersMode, readingsOf, writtenOf } from './counters';
import japanese from './index';

// #290, FR-246: Japanese counter practice.

const byCounter = (c: string) => counters.find((x) => x.counter === c)!;
const read = (c: string, n: (typeof COUNTS)[number]) => readingsOf(byCounter(c), n);

describe('counter table', () => {
  it('has a reading list as long as COUNTS for every counter', () => {
    for (const c of counters) expect(c.readings).toHaveLength(COUNTS.length);
  });

  it('reads 本 with its sound changes, 4 as よん, 7 as なな and the 8 and 10 variants', () => {
    expect(COUNTS.slice(0, 10).map((n) => read('本', n)[0])).toEqual([
      'いっぽん',
      'にほん',
      'さんぼん',
      'よんほん',
      'ごほん',
      'ろっぽん',
      'ななほん',
      'はっぽん',
      'きゅうほん',
      'じゅっぽん',
    ]);
    expect(read('本', '8')).toEqual(['はっぽん', 'はちほん']);
    expect(read('本', '10')).toEqual(['じゅっぽん', 'じっぽん']);
    expect(['100', '1000', '何'].map((n) => read('本', n as never)[0])).toEqual([
      'ひゃっぽん',
      'せんぼん',
      'なんぼん',
    ]);
  });

  it('reads 人 irregularly: ひとり, ふたり, よにん and the きゅうにん/くにん variant', () => {
    expect([read('人', '1'), read('人', '2'), read('人', '4')]).toEqual([
      ['ひとり'],
      ['ふたり'],
      ['よにん'],
    ]);
    expect(read('人', '7')).toEqual(['ななにん', 'しちにん']);
    expect(read('人', '9')).toEqual(['きゅうにん', 'くにん']);
  });

  it('reads つ with the native numbers and is not used for 100 and 1000', () => {
    expect(COUNTS.slice(0, 10).map((n) => read('つ', n)[0])).toEqual([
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
    ]);
    expect(read('つ', '100')).toEqual([]);
    expect(read('つ', '1000')).toEqual([]);
    expect(read('つ', '何')).toEqual(['いくつ']);
  });

  it('reads the other counters: 枚, 匹, 個, 台, 冊, 杯, 回', () => {
    expect(read('枚', '7')).toEqual(['ななまい', 'しちまい']);
    expect(read('匹', '3')).toEqual(['さんびき']);
    expect(read('匹', '10')).toEqual(['じゅっぴき', 'じっぴき']);
    expect(read('個', '6')).toEqual(['ろっこ']);
    expect(read('台', '1000')).toEqual(['せんだい']);
    expect(read('冊', '100')).toEqual(['ひゃくさつ', 'ひゃっさつ']);
    expect(read('杯', '1')).toEqual(['いっぱい']);
    expect(read('杯', '2')).toEqual(['にはい']);
    expect(read('回', '3')).toEqual(['さんかい', 'さんがい']);
    expect(read('回', '何')).toEqual(['なんかい', 'なんがい']);
  });

  it('writes the number with the counter, except for つ', () => {
    expect(writtenOf(byCounter('本'), '3')).toBe('3本');
    expect(writtenOf(byCounter('本'), '何')).toBe('何本');
    expect(writtenOf(byCounter('つ'), '3')).toBe('3つ');
    expect(writtenOf(byCounter('つ'), '10')).toBe('十');
    expect(writtenOf(byCounter('つ'), '何')).toBe('いくつ');
  });
});

describe('counters practice mode', () => {
  const rightAnswer = (e: Exercise): unknown => {
    const p = e.payload as Record<string, unknown>;
    return e.type === 'choice' ? p.correct : (p.accept as { text: string }[])[0]!.text;
  };
  // A session uses 3 counters, so many sessions are needed to see them all.
  const exercises = Array.from({ length: 150 }, () => countersMode.generate(10).exercises).flat();

  it('is listed by the plugin with a recommended place on the path', () => {
    expect(japanese.practiceModes).toContain(countersMode);
    expect(countersMode.id).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(countersMode.recommendedFrom).toEqual({ levelCode: 'N5', unit: 20 });
  });

  it('generates the number asked for, valid for their schema and right on their own answer', () => {
    expect(countersMode.generate(10).exercises).toHaveLength(10);
    expect(countersMode.generate(0)).toEqual({ exercises: [], cards: [] });
    for (const e of exercises) {
      getExerciseType(e.type).payloadSchema.parse(e.payload);
      expect(gradeResponse(e, { attempts: [rightAnswer(e)] }, japanese)).toEqual({
        result: 'correct',
      });
    }
  });

  it('asks choice, read, reverse and how-many questions', () => {
    const prompts = exercises.map((e) => String((e.payload as { prompt: string }).prompt));
    expect(new Set(exercises.map((e) => e.type))).toEqual(new Set(['choice', 'typed_answer']));
    expect(prompts.some((p) => p.startsWith('Which counter for'))).toBe(true);
    expect(prompts.some((p) => p.startsWith('Read '))).toBe(true);
    expect(prompts.some((p) => p.startsWith('Say "'))).toBe(true);
    expect(prompts.some((p) => p.startsWith('Ask "how many?"'))).toBe(true);
  });

  it('offers one right counter among four different options', () => {
    const choices = exercises.filter((e) => e.type === 'choice');
    for (const e of choices) {
      const { options } = e.payload as { options: { text: string }[]; correct: number };
      expect(new Set(options.map((o) => o.text)).size).toBe(4);
      const right = options[(e.payload as { correct: number }).correct]!.text;
      expect(counters.map((c) => c.counter)).toContain(right);
    }
  });

  it('never offers つ against a right 個 (or the reverse), as either counts general things', () => {
    for (const e of exercises.filter((x) => x.type === 'choice')) {
      const { options, correct } = e.payload as { options: { text: string }[]; correct: number };
      if (['個', 'つ'].includes(options[correct]!.text)) {
        expect(options.filter((o) => ['個', 'つ'].includes(o.text))).toHaveLength(1);
      }
    }
  });

  it('accepts either of 個 and つ when asked in reverse for a general thing', () => {
    const reverse = exercises.filter(
      (e) =>
        e.type === 'typed_answer' &&
        String((e.payload as { prompt: string }).prompt).startsWith('Say "three'),
    );
    const general = reverse.filter((e) =>
      ((e.payload as { accept: unknown }).accept as { text: string }[]).some(
        (a) => a.text === 'みっつ',
      ),
    );
    expect(general.length).toBeGreaterThan(0);
    for (const e of general) {
      const texts = ((e.payload as { accept: unknown }).accept as { text: string }[]).map(
        (a) => a.text,
      );
      expect(texts).toEqual(expect.arrayContaining(['みっつ', '3つ', 'さんこ', '3個']));
    }
  });

  it('accepts every variant reading of a number', () => {
    const e: Exercise = {
      type: 'typed_answer',
      payload: {
        prompt: 'Read 8本',
        answerLanguage: 'target',
        accept: read('本', '8').map((text) => ({ text, tiles: [] })),
      },
    };
    for (const a of ['はっぽん', 'はちほん']) {
      expect(gradeResponse(e, { attempts: [a] }, japanese)).toEqual({ result: 'correct' });
    }
    expect(gradeResponse(e, { attempts: ['はちぼん'] }, japanese).result).toBe('wrong');
  });

  it('uses at most 3 counters a session, with one card each', () => {
    for (let i = 0; i < 50; i++) {
      const { exercises: ex, cards } = countersMode.generate(10);
      expect(cards.length).toBeGreaterThan(0);
      expect(cards.length).toBeLessThanOrEqual(3);
      expect(new Set(cards.map((c) => c.term)).size).toBe(cards.length);
      // Every counter a question is about has a card.
      const terms = new Set(cards.map((c) => c.term));
      for (const e of ex.filter((x) => x.type === 'choice')) {
        const p = e.payload as { options: { text: string }[]; correct: number };
        expect(terms).toContain(p.options[p.correct]!.text);
      }
    }
  });

  it('makes a card of the readings and what the counter counts', () => {
    const [card] = countersMode.generate(10).cards;
    expect(card!.reading).toBeTruthy();
    expect(card!.meaning).toBeTruthy();
    expect(card!.spoken).toBeTruthy();
    const all = counters.map((c) => c.counter);
    expect(all).toContain(card!.term);
  });

  it('never accepts a bare 10 for つ, which is written 十', () => {
    for (const x of exercises) {
      const accept = (x.payload as { accept?: { text: string }[] }).accept ?? [];
      expect(accept.map((a) => a.text)).not.toContain('10');
    }
    const ten = exercises.find((x) =>
      ((x.payload as { accept?: { text: string }[] }).accept ?? []).some((a) => a.text === '十'),
    );
    expect(gradeResponse(ten!, { attempts: ['十'] }, japanese)).toEqual({ result: 'correct' });
  });

  it('never asks to read つ at 10, and never offers 個 or つ as a wrong choice', () => {
    for (const e of exercises) {
      const p = e.payload as { prompt: string; options?: { text: string }[]; correct?: number };
      expect(p.prompt).not.toBe('Read 十');
      if (e.type === 'choice') {
        const wrong = p.options!.filter((_, i) => i !== p.correct).map((o) => o.text);
        for (const w of wrong) expect(['個', 'つ']).not.toContain(w);
      }
    }
  });
});

describe('counters session repeats (FR-246)', () => {
  it('does not repeat a question in a session', () => {
    for (let i = 0; i < 100; i++) {
      const keys = countersMode.generate(5).exercises.map(questionKey);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});
