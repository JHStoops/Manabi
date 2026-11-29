import { BOOSTER_RULES, boostedXp, grantBoosters } from './index';
import type { Booster } from './index';

const now = new Date('2026-11-28T12:00:00Z');
const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
const running = (multiplier: number, endsInMinutes: number): Booster => ({
  multiplier,
  reason: 'running',
  startedAt: at(-1),
  endsAt: at(endsInMinutes),
});

describe('BOOSTER_RULES (Product Spec section 9)', () => {
  it('matches the booster table', () => {
    expect(BOOSTER_RULES).toEqual({
      perfect_lesson: { multiplier: 1.5, minutes: 10 },
      daily_goal: { multiplier: 2, minutes: 15 },
      reviews_cleared: { multiplier: 2, minutes: 15 },
      unit_complete: { multiplier: 3, minutes: 15 },
      streak_week: { multiplier: 3, minutes: 15 },
    });
  });

  it('uses reason codes the boosters.reason CHECK accepts', () => {
    for (const reason of Object.keys(BOOSTER_RULES)) expect(reason).toMatch(/^[a-z][a-z0-9_]*$/);
  });
});

describe('grantBoosters (FR-169)', () => {
  it.each([
    ['perfect_lesson', 1.5, 10],
    ['daily_goal', 2, 15],
    ['reviews_cleared', 2, 15],
    ['unit_complete', 3, 15],
    ['streak_week', 3, 15],
  ] as const)('starts %s at %sx for %s minutes with none active', (trigger, multiplier, mins) => {
    expect(grantBoosters(null, [trigger], now)).toEqual({
      multiplier,
      reason: trigger,
      startedAt: now,
      endsAt: at(mins),
    });
  });

  it('replaces a running booster with a higher one, starting now', () => {
    expect(grantBoosters(running(1.5, 4), ['unit_complete'], now)).toEqual({
      multiplier: 3,
      reason: 'unit_complete',
      startedAt: now,
      endsAt: at(15),
    });
  });

  it('adds 5 minutes to a running booster for an equal or lower one', () => {
    expect(grantBoosters(running(2, 4), ['daily_goal'], now)).toEqual(running(2, 9));
    expect(grantBoosters(running(3, 4), ['perfect_lesson'], now)).toEqual(running(3, 9));
  });

  it('applies several triggers highest first', () => {
    // 3x starts; the 2x and 1.5x each add 5 minutes, whatever order they fired in.
    expect(grantBoosters(null, ['perfect_lesson', 'daily_goal', 'unit_complete'], now)).toEqual({
      multiplier: 3,
      reason: 'unit_complete',
      startedAt: now,
      endsAt: at(25),
    });
  });

  it('returns the active booster unchanged with no triggers', () => {
    const active = running(2, 4);
    expect(grantBoosters(active, [], now)).toBe(active);
    expect(grantBoosters(null, [], now)).toBeNull();
  });
});

describe('boostedXp (FR-170)', () => {
  it('multiplies and rounds', () => {
    expect(boostedXp(10, 1)).toBe(10);
    expect(boostedXp(10, 1.5)).toBe(15);
    expect(boostedXp(1, 1.5)).toBe(2);
    expect(boostedXp(5, 3)).toBe(15);
  });
});
