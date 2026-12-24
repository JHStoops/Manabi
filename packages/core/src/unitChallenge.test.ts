import type { ChallengeCandidate } from './index';
import { unitChallengePools } from './index';

// FR-057, DR-13: the unit challenge pool.

const levels = ['kana', 'N5', 'N4', 'N3'];
// The unit asked about teaches items 1 and 2; 3 is taught earlier and 4 in a later unit.
const units = [
  { sectionLevel: 'N5', itemIds: [3], completed: false },
  { sectionLevel: 'N5', itemIds: [1, 2], completed: true },
  { sectionLevel: 'N5', itemIds: [4], completed: false },
];
const sentence = (over: Partial<ChallengeCandidate>): ChallengeCandidate => ({
  itemIds: [1, 3],
  vocabLevelCode: 'N5',
  grammarLevelCode: 'N4',
  challengeOverride: null,
  ...over,
});
const inPool = (s: ChallengeCandidate) =>
  unitChallengePools([s], levels, units).get(1)!.length === 1;

describe('unitChallengePools (FR-057)', () => {
  it('includes grammar exactly one level up with vocabulary at or below the section level', () => {
    expect(inPool(sentence({}))).toBe(true);
    expect(inPool(sentence({ vocabLevelCode: 'kana' }))).toBe(true);
    expect(inPool(sentence({ vocabLevelCode: null }))).toBe(true);
  });

  it('excludes vocabulary above the section level', () => {
    expect(inPool(sentence({ vocabLevelCode: 'N4' }))).toBe(false);
  });

  it('excludes grammar two levels up, at the level, or none', () => {
    expect(inPool(sentence({ grammarLevelCode: 'N3' }))).toBe(false);
    expect(inPool(sentence({ grammarLevelCode: 'N5' }))).toBe(false);
    expect(inPool(sentence({ grammarLevelCode: null }))).toBe(false);
  });

  it('honors overrides either way', () => {
    expect(inPool(sentence({ grammarLevelCode: 'N5', challengeOverride: true }))).toBe(true);
    expect(inPool(sentence({ challengeOverride: false }))).toBe(false);
  });

  it('excludes words from later units, and sentences with no word from the unit', () => {
    expect(inPool(sentence({ itemIds: [1, 4] }))).toBe(false);
    expect(inPool(sentence({ itemIds: [1, 4], challengeOverride: true }))).toBe(false);
    expect(inPool(sentence({ itemIds: [3] }))).toBe(false);
    expect(inPool(sentence({ itemIds: [] }))).toBe(false);
  });

  it('gives only completed units a pool, and a sentence to every unit that fits', () => {
    const both = unitChallengePools([sentence({ itemIds: [1] })], levels, [
      { sectionLevel: 'N5', itemIds: [1], completed: true },
      { sectionLevel: 'N5', itemIds: [2], completed: true },
      // Taught again: the item belongs to this unit too.
      { sectionLevel: 'N5', itemIds: [1, 1], completed: true },
      { sectionLevel: 'N5', itemIds: [1], completed: false },
    ]);
    expect([...both].map(([k, pool]) => [k, pool.length])).toEqual([
      [0, 1],
      [1, 0],
      [2, 1],
    ]);
  });

  it('agrees with the rule applied to each unit and sentence in turn', () => {
    // A small deterministic generator, so a failure repeats.
    let seed = 7;
    const rand = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    const some = (n: number, max: number) => Array.from({ length: rand(n) }, () => rand(max));
    const level = () => [null, 'gone', ...levels][rand(6)]!;
    const path = Array.from({ length: 30 }, (_, k) => ({
      sectionLevel: levels[Math.floor(k / 8)]!,
      itemIds: some(6, 60),
      completed: rand(3) > 0,
    }));
    const sentences = Array.from({ length: 3000 }, () => ({
      itemIds: some(4, 60),
      vocabLevelCode: level(),
      grammarLevelCode: level(),
      challengeOverride: [null, null, true, false][rand(4)]!,
    }));
    const expected = path.flatMap((unit, k) => {
      if (!unit.completed) return [];
      const taught = new Set(path.slice(0, k + 1).flatMap((u) => u.itemIds));
      const rank = levels.indexOf(unit.sectionLevel);
      const pool = sentences.filter((s) => {
        if (s.challengeOverride === false) return false;
        if (!s.itemIds.every((id) => taught.has(id))) return false;
        if (!s.itemIds.some((id) => unit.itemIds.includes(id))) return false;
        if (s.challengeOverride) return true;
        const vocab = s.vocabLevelCode === null ? -1 : levels.indexOf(s.vocabLevelCode);
        if (s.vocabLevelCode !== null && (vocab < 0 || vocab > rank)) return false;
        return s.grammarLevelCode !== null && levels.indexOf(s.grammarLevelCode) === rank + 1;
      });
      return [[k, pool]];
    });
    const pools = [...unitChallengePools(sentences, levels, path)];
    expect(pools).toEqual(expected);
    expect(pools.some(([, pool]) => pool.length > 1)).toBe(true);
  });
});
