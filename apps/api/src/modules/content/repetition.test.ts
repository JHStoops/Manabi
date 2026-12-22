import { join } from 'node:path';
import type { PackLesson } from '@manabi/core';
import { loadAnalyzer } from '@manabi/importers';
import { readPack } from './packFiles';

// The repetition targets of the level plans (#449, content/ja-en/plan/n5.md to n1.md): every word
// comes back in the next 3 units and again 5 or more units later. A word counts as back when an authored exercise of
// a later unit links it, or has it in its text or its correct answer.
//
// Limits: tokens of one or two hiragana are skipped, because the analyzer often cuts longer words
// into them, so such words count only through a link. Homophones written the same count together.

const PACK = join(__dirname, '../../../../../content/ja-en');
// These read the whole pack, which grows with each level.
jest.setTimeout(30_000);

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

const PLANNED = ['ja-en:n5:', 'ja-en:n4:', 'ja-en:n3:', 'ja-en:n2:', 'ja-en:n1:'];
const isPlanned = (unit: { key: string }) => PLANNED.some((prefix) => unit.key.startsWith(prefix));

test('every word comes back within 3 units and again 5 or more units later', async () => {
  const pack = await readPack(PACK);
  const analyze = await loadAnalyzer('kuromoji-ipadic');
  const units = pack.units.filter(isPlanned);
  const taughtIn = new Map<string, number>();
  units.forEach((unit, n) => {
    for (const key of unit.lessons.flatMap((l) => l.items ?? [])) {
      if (key.startsWith('ja:word:') && !taughtIn.has(key)) taughtIn.set(key, n);
    }
  });
  const byText = new Map<string, string[]>();
  for (const key of taughtIn.keys()) {
    for (const text of new Set(key.split(':').slice(2))) {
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
    const linked = [...JSON.stringify(exercises).matchAll(/"item":"(ja:word:[^"]+)"/g)];
    const read = exercises
      .flatMap((e) => texts(e.payload as Payload))
      .flatMap((text) => analyze(text))
      .filter((t) => !SKIPPED.includes(t.pos[0]!) && !/^[ぁ-ん]{1,2}$/.test(t.surface))
      .flatMap((t) => known(t.surface, n) ?? known(t.baseForm ?? '', n) ?? []);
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
  const units = (await readPack(PACK)).units.filter(isPlanned);
  expect(units.filter((u) => u.key.startsWith('ja-en:n5:'))).toHaveLength(42);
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
  const pack = await readPack(PACK);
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
