import type { ChallengeCandidate } from './index';
import { unitChallengePool } from './index';

// FR-057, DR-13: the unit challenge pool.

const unit = {
  levels: ['kana', 'N5', 'N4', 'N3'],
  sectionLevel: 'N5',
  // Items 1 and 2 are taught in the unit, 3 earlier; 4 comes in a later unit.
  unitItemIds: new Set([1, 2]),
  taughtItemIds: new Set([1, 2, 3]),
};
const sentence = (over: Partial<ChallengeCandidate>): ChallengeCandidate => ({
  itemIds: [1, 3],
  vocabLevelCode: 'N5',
  grammarLevelCode: 'N4',
  challengeOverride: null,
  ...over,
});
const inPool = (s: ChallengeCandidate) => unitChallengePool([s], unit).length === 1;

describe('unitChallengePool (FR-057)', () => {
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
});
