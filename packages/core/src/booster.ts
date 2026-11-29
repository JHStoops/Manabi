import { z } from 'zod';
import { timestampSchema } from './primitives';

/**
 * XP booster rules (FR-169; Product Spec section 9, SDD section 7). Pure functions; the API grants
 * boosters after a progress transaction and multiplies each award by the active one (FR-170).
 */

/**
 * FR-169: the booster each trigger earns. The keys are the `reason` codes stored in boosters.
 * These are the Product Spec's starting values, kept here as configuration like XP_RULES.
 */
export const BOOSTER_RULES = {
  /** Finishing a lesson with no exercise marked incorrect. */
  perfect_lesson: { multiplier: 1.5, minutes: 10 },
  daily_goal: { multiplier: 2, minutes: 15 },
  /** Finishing a review session with nothing left due (owner decision 2026-11-28). */
  reviews_cleared: { multiplier: 2, minutes: 15 },
  /** Finishing a unit by its lessons or by a test-out pass (owner decision 2026-11-28). */
  unit_complete: { multiplier: 3, minutes: 15 },
  /** Each 7th day of a streak. */
  streak_week: { multiplier: 3, minutes: 15 },
} as const;
export type BoosterTrigger = keyof typeof BOOSTER_RULES;

/** FR-169: `streak_week` fires on each multiple of this many streak days. */
export const BOOSTER_STREAK_DAYS = 7;

/** FR-169: an equal or lower booster earned while one runs adds this to the running one. */
export const BOOSTER_EXTEND_MINUTES = 5;

export interface Booster {
  multiplier: number;
  reason: string;
  startedAt: Date;
  endsAt: Date;
}

const addMinutes = (at: Date, minutes: number) => new Date(at.getTime() + minutes * 60_000);

/**
 * FR-169: the booster after `triggers` fire at `now`, given the one active then (or null). At most
 * one is active: a higher multiplier replaces it and starts now; an equal or lower one adds 5
 * minutes. Several triggers apply highest first, so the order they fired in does not matter.
 * Returns `active` itself when nothing changes.
 */
export function grantBoosters(
  active: Booster | null,
  triggers: readonly BoosterTrigger[],
  now: Date,
): Booster | null {
  const sorted = [...triggers].sort(
    (a, b) => BOOSTER_RULES[b].multiplier - BOOSTER_RULES[a].multiplier,
  );
  let booster = active;
  for (const reason of sorted) {
    const { multiplier, minutes } = BOOSTER_RULES[reason];
    booster =
      booster && multiplier <= booster.multiplier
        ? { ...booster, endsAt: addMinutes(booster.endsAt, BOOSTER_EXTEND_MINUTES) }
        : { multiplier, reason, startedAt: now, endsAt: addMinutes(now, minutes) };
  }
  return booster;
}

/** FR-170: an award's final amount under a booster's multiplier (1 with none), rounded. */
export function boostedXp(baseAmount: number, multiplier: number): number {
  return Math.round(baseAmount * multiplier);
}

/** FR-169: the active booster on the Learn tab and in the player (part of GET /me/stats). */
export const activeBoosterSchema = z.object({
  multiplier: z.number().gt(1),
  endsAt: timestampSchema,
});
export type ActiveBooster = z.infer<typeof activeBoosterSchema>;
