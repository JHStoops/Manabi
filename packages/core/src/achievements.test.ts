import {
  achievementItemTypes,
  achievementsSeenRequestSchema,
  isFullScreenCelebration,
  metricAppliesTo,
  newlyEarned,
  parseMetric,
} from './achievements';

// FR-165: the pure parts of the achievements engine.

describe('parseMetric', () => {
  it('splits a family from its data argument', () => {
    expect(parseMetric('streak_days')).toEqual({ family: 'streak_days', arg: null });
    expect(parseMetric('familiar_items:characters')).toEqual({
      family: 'familiar_items',
      arg: 'characters',
    });
    expect(parseMetric('sections_completed')).toEqual({ family: 'sections_completed', arg: null });
  });

  it('rejects unknown families and a missing or unexpected argument', () => {
    expect(parseMetric('mystery')).toBeNull();
    expect(parseMetric('familiar_items')).toBeNull();
    expect(parseMetric('familiar_items:')).toBeNull();
    expect(parseMetric('streak_days:7')).toBeNull();
    expect(parseMetric('levels_completed')).toEqual({ family: 'levels_completed', arg: null });
    expect(parseMetric('sections_completed:N5')).toBeNull();
  });
});

describe('metricAppliesTo (#272)', () => {
  const plugin = (characters: string[], strokeDrawing: boolean) => ({
    achievementItemTypes: { characters, words: ['word'], grammar: ['grammar'] },
    features: {
      characterStudy: characters.length > 0,
      strokeDrawing,
      readingAnnotations: false,
      inputConversion: false,
    },
  });

  it('maps a role to the language plugin item types, none for an unknown role', () => {
    expect(achievementItemTypes(plugin(['kanji'], true), 'characters')).toEqual(['kanji']);
    expect(achievementItemTypes(plugin(['kanji'], true), 'toString')).toEqual([]);
  });

  it('leaves out roles the language has no types for, and drawing without stroke drawing', () => {
    const ja = plugin(['kanji'], true);
    const es = plugin([], false);
    expect(metricAppliesTo('familiar_items:characters', ja)).toBe(true);
    expect(metricAppliesTo('familiar_items:characters', es)).toBe(false);
    expect(metricAppliesTo('familiar_items:words', es)).toBe(true);
    expect(metricAppliesTo('characters_drawn', ja)).toBe(true);
    expect(metricAppliesTo('characters_drawn', es)).toBe(false);
    expect(metricAppliesTo('sections_completed', es)).toBe(true);
    expect(metricAppliesTo('streak_days', es)).toBe(true);
    expect(metricAppliesTo('mystery', ja)).toBe(false);
  });
});

describe('newlyEarned', () => {
  const definitions = [
    { key: 'streak_7', metric: 'streak_days', threshold: 7 },
    { key: 'streak_30', metric: 'streak_days', threshold: 30 },
    { key: 'characters_10', metric: 'familiar_items:characters', threshold: 10 },
  ];

  it.each([
    [6, []],
    [7, ['streak_7']],
    [29, ['streak_7']],
    [30, ['streak_7', 'streak_30']],
    [365, ['streak_7', 'streak_30']],
  ])('a %i-day streak meets %j', (days, keys) => {
    expect(newlyEarned(definitions, new Map([['streak_days', days]]), new Set())).toEqual(keys);
  });

  it('skips achievements already earned and metrics with no value', () => {
    const values = new Map([['streak_days', 30]]);
    expect(newlyEarned(definitions, values, new Set(['streak_7']))).toEqual(['streak_30']);
    expect(newlyEarned(definitions, new Map(), new Set())).toEqual([]);
  });
});

describe('celebrations', () => {
  it('shows streak milestones full-screen (Product Spec section 9)', () => {
    expect(isFullScreenCelebration({ group: 'streak' })).toBe(true);
    expect(isFullScreenCelebration({ group: 'characters' })).toBe(false);
  });

  it('accepts 1 to 100 unlocks (key and language) to mark seen', () => {
    const parse = (achievements: unknown) =>
      achievementsSeenRequestSchema.safeParse({ achievements }).success;
    expect(parse([])).toBe(false);
    expect(parse([{ key: 'streak_7', language: null }])).toBe(true);
    expect(parse([{ key: 'words_100', language: 'ja' }])).toBe(true);
    expect(parse([{ key: 'words_100' }])).toBe(false);
    expect(parse([{ key: 'words_100', language: 'Japanese' }])).toBe(false);
  });
});
