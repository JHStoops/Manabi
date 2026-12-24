import { join } from 'node:path';
import type { AnalyzerToken, PackLesson } from '@manabi/core';
import { loadAnalyzer } from '@manabi/importers';
import { spanish } from '@manabi/lang-es';
import { russian } from '@manabi/lang-ru';
import { readPack } from './packFiles';

// The repetition targets of the level plans (#449, #528, content/<course>/plan): every word
// comes back in the next 3 units and again 5 or more units later. A word counts as back when an authored exercise of
// a later unit links it, or has it in its text or its correct answer.
//
// Limits: tokens of one or two hiragana are skipped, because the analyzer often cuts longer words
// into them, so such words count only through a link. Homophones written the same count together.

interface Course {
  /** From the repo root: scripts/affected.ts finds this file by it. */
  pack: string;
  planned: string[];
  /** How many units a level has, once all are written. */
  complete: Record<string, number>;
  analyzer: string;
  /** Splits a text into words, each as the forms its taught word may have. */
  words: (tokens: AnalyzerToken[]) => (string | null)[][];
}

const japanese: Course = {
  pack: 'content/ja-en',
  planned: ['ja-en:n5:', 'ja-en:n4:', 'ja-en:n3:', 'ja-en:n2:', 'ja-en:n1:'],
  complete: { 'ja-en:n5:': 42 },
  analyzer: 'kuromoji-ipadic',
  words: (tokens) =>
    tokens
      .filter((t) => !SKIPPED.includes(t.pos[0]!) && !/^[ぁ-ん]{1,2}$/.test(t.surface))
      .map((t) => [t.surface, t.baseForm]),
};
const spanishCourse: Course = {
  pack: 'content/es-en',
  planned: ['es-en:a1:', 'es-en:a2:', 'es-en:b1:', 'es-en:b2:', 'es-en:c1:', 'es-en:c2:'],
  complete: {
    'es-en:a1:': 64,
    'es-en:a2:': 70,
    'es-en:b1:': 51,
    'es-en:b2:': 38,
    'es-en:c1:': 30,
    'es-en:c2:': 60,
  },
  analyzer: 'lexicon-es',
  words: (tokens) => spanish.segment(tokens).flatMap((t) => (t.counted ? [[t.base]] : [])),
};
const russianCourse: Course = {
  pack: 'content/ru-en',
  planned: ['ru-en:a1:', 'ru-en:a2:', 'ru-en:b1:', 'ru-en:b2:', 'ru-en:c1:', 'ru-en:c2:'],
  complete: {
    'ru-en:a1:': 47,
    'ru-en:a2:': 48,
    'ru-en:b1:': 55,
    'ru-en:b2:': 90,
    'ru-en:c1:': 39,
    'ru-en:c2:': 16,
  },
  analyzer: 'lexicon-ru',
  words: (tokens) => russian.segment(tokens).flatMap((t) => (t.counted ? [[t.base]] : [])),
};
const packPath = (name: string) => join(__dirname, '../../../../..', name);
// These read the whole pack, which grows with each level.
jest.setTimeout(120_000);

const SKIPPED = ['助詞', '助動詞', '記号'];

interface Payload {
  prompt?: string;
  before?: string;
  after?: string;
  accept?: { text: string }[];
  options?: { text: string }[];
  correct?: number;
  answer?: { text: string };
}

/** The texts a learner reads or produces: prompts and correct answers, not the wrong options. */
function texts(payload: Payload): string[] {
  const accepted = payload.accept?.[0]?.text ?? '';
  const correct = payload.correct === undefined ? undefined : payload.options?.[payload.correct];
  return [
    payload.prompt ?? '',
    `${payload.before ?? ''}${accepted}${payload.after ?? ''}`,
    correct?.text ?? '',
    payload.answer?.text ?? '',
  ];
}

describe.each([japanese, spanishCourse, russianCourse])(
  '$pack',
  ({ pack: name, planned, complete, analyzer, words }) => {
    let pack: Awaited<ReturnType<typeof readPack>>;
    beforeAll(async () => {
      pack = await readPack(packPath(name));
    });
    const isPlanned = (unit: { key: string }) =>
      planned.some((prefix) => unit.key.startsWith(prefix));

    test('every word comes back within 3 units and again 5 or more units later', async () => {
      const analyze = await loadAnalyzer(analyzer);
      const units = pack.units.filter(isPlanned);
      const taughtIn = new Map<string, number>();
      units.forEach((unit, n) => {
        for (const key of unit.lessons.flatMap((l) => l.items ?? [])) {
          if (/^[a-z]+:word:/.test(key) && !taughtIn.has(key)) taughtIn.set(key, n);
        }
      });
      const byText = new Map<string, string[]>();
      for (const key of taughtIn.keys()) {
        for (const text of new Set(
          key
            .split(':')
            .slice(2)
            .map((t) => t.replaceAll('_', ' ')),
        )) {
          byText.set(text, [...(byText.get(text) ?? []), key]);
        }
      }

      // Only words taught by unit `n`: 泳ぎます is the verb until N4 teaches the noun 泳ぎ.
      const known = (text: string, n: number) => {
        const keys = (byText.get(text) ?? []).filter((key) => taughtIn.get(key)! <= n);
        return keys.length > 0 ? keys : undefined;
      };
      const wordsIn = (lesson: PackLesson, n: number): string[] => {
        const exercises = lesson.exercises ?? [];
        const linked = [...JSON.stringify(exercises).matchAll(/"item":"([a-z]+:word:[^"]+)"/g)];
        const read = exercises
          .flatMap((e) => texts(e.payload as Payload))
          // Russian lessons show the stress (во́ду), which the analyzer's words lack.
          .flatMap((text) => words(analyze(text.replaceAll('\u0301', ''))))
          .flatMap((forms) => forms.map((f) => known(f ?? '', n)).find((keys) => keys) ?? []);
        return [...linked.map((m) => m[1]!), ...read];
      };
      const gaps = new Map([...taughtIn.keys()].map((key) => [key, new Set<number>()]));
      units.forEach((unit, n) => {
        for (const key of unit.lessons.flatMap((lesson) => wordsIn(lesson, n)))
          gaps.get(key)?.add(n - taughtIn.get(key)!);
      });

      // Words of the last units come back once the next units are written.
      const missing = (after: number, isBack: (gap: number) => boolean) =>
        [...taughtIn]
          .filter(([key, n]) => n + after < units.length && ![...gaps.get(key)!].some(isBack))
          .map(([key]) => key);
      expect(missing(3, (gap) => gap >= 1 && gap <= 3)).toEqual([]);
      expect(missing(5, (gap) => gap >= 5)).toEqual([]);
    });

    test('every unit ends with a review of 10 to 15 exercises (FR-041)', async () => {
      const units = pack.units.filter(isPlanned);
      expect(units.length).toBeGreaterThan(10);
      for (const [level, count] of Object.entries(complete))
        expect([level, units.filter((u) => u.key.startsWith(level)).length]).toEqual([
          level,
          count,
        ]);
      for (const unit of units) {
        const review = unit.lessons.at(-1)!;
        expect(review.type).toBe('unit_review');
        expect(review.exercises!.length).toBeGreaterThanOrEqual(10);
        expect(review.exercises!.length).toBeLessThanOrEqual(15);
      }
    });

    // FR-257: three rounds play 10, 7 and 6 of a grammar lesson's own exercises. Points with
    // `particles` get generated ones too.
    test('every grammar lesson has enough exercises for three rounds without repeats', async () => {
      const particles = new Set(
        pack.items
          .filter((i) => i.type === 'grammar' && 'particles' in (i.data ?? {}))
          .map((i) => i.key),
      );
      const short = pack.units
        .filter(isPlanned)
        .flatMap((u) => u.lessons)
        .filter((l) => l.type === 'grammar')
        .filter((l) => {
          const generated = l.items?.some((key) => particles.has(key));
          return (l.exercises?.length ?? 0) < (generated ? 17 : 23);
        })
        .map((l) => l.key);
      expect(short).toEqual([]);
    });
  },
);
