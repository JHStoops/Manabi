import { z } from 'zod';
import type { AchievementItemRole, LanguagePlugin } from './languagePlugin';
import { langCodeSchema, stableKeySchema, timestampSchema } from './primitives';

/**
 * Achievements (FR-165; Product Spec section 9, SDD section 7). A definition is data: a metric
 * and a threshold, seeded by migrations 0015 and 0019. A metric is a family name, optionally
 * followed by `:` and an argument the family reads as data (a neutral item role), so no
 * language-specific rule lives in code. The server computes the metric values inside progress
 * transactions; this module holds the shared schemas and the pure checks.
 *
 * #272: one system-wide, language-neutral set. Content achievements (the per-language families
 * below) are earned once per language; the others once per account.
 */

/** Product Spec section 9: the achievement groups (stored as `achievements.group_key`). */
export const achievementGroupSchema = z.enum([
  'streak',
  'characters',
  'words',
  'grammar',
  'course',
  'effort',
  'drawing',
]);
export type AchievementGroup = z.infer<typeof achievementGroupSchema>;

/**
 * The metric families the server knows how to compute:
 * - `streak_days`: the current streak in days.
 * - `familiar_items:<role>`: items of the language's types for that role (the plugin's
 *   `achievementItemTypes`) with every review facet at stage 4 (Familiar) or above.
 * - `learned_items:<role>`: items of the role's types that have entered reviews.
 * - `sections_completed`: sections of the language whose every published unit is finished.
 * - `levels_completed`: levels of the language whose every section is finished (#449).
 * - `perfect_lessons`: lessons completed at least once with 100% accuracy.
 * - `reviews_in_day`: review answers on the learner's current local date.
 * - `xp_in_week`: XP earned this week (the leaderboard's week, FR-180).
 * - `characters_drawn`: distinct characters of the language drawn from memory (EX-12) in
 *   completed lessons.
 */
export const METRIC_FAMILIES = [
  'streak_days',
  'familiar_items',
  'learned_items',
  'sections_completed',
  'levels_completed',
  'perfect_lessons',
  'reviews_in_day',
  'xp_in_week',
  'characters_drawn',
] as const;
export type MetricFamily = (typeof METRIC_FAMILIES)[number];

/** #272: families counted within one language and earned once per language. */
export const PER_LANGUAGE_FAMILIES: readonly MetricFamily[] = [
  'familiar_items',
  'learned_items',
  'sections_completed',
  'levels_completed',
  'characters_drawn',
];

/** The family and argument of a metric name; null for a family the server does not know. */
export function parseMetric(metric: string): { family: MetricFamily; arg: string | null } | null {
  const at = metric.indexOf(':');
  const family = at === -1 ? metric : metric.slice(0, at);
  const arg = at === -1 ? null : metric.slice(at + 1);
  if (!(METRIC_FAMILIES as readonly string[]).includes(family)) return null;
  const needsArg = ['familiar_items', 'learned_items'].includes(family);
  if (needsArg !== (arg !== null && arg !== '')) return null;
  return { family: family as MetricFamily, arg };
}

type AchievementPlugin = Pick<LanguagePlugin, 'achievementItemTypes' | 'features'>;

/** The language's item types for a role; none for a role the plugin does not know. */
export function achievementItemTypes(plugin: AchievementPlugin, role: string): readonly string[] {
  return Object.hasOwn(plugin.achievementItemTypes, role)
    ? plugin.achievementItemTypes[role as AchievementItemRole]
    : [];
}

/**
 * #272: whether a per-language metric can apply to a language: a role the language has item
 * types for, and drawing only where the language has stroke drawing. Account-wide: always.
 */
export function metricAppliesTo(metric: string, plugin: AchievementPlugin): boolean {
  const parsed = parseMetric(metric);
  if (!parsed) return false;
  if (parsed.family === 'characters_drawn') return plugin.features.strokeDrawing;
  if (parsed.arg !== null) return achievementItemTypes(plugin, parsed.arg).length > 0;
  return true;
}

/** A definition as the engine reads it. */
export interface AchievementDefinition {
  key: string;
  metric: string;
  threshold: number;
}

/**
 * FR-165: the keys of definitions newly met: the metric's value has reached the threshold and the
 * learner has not earned the achievement yet. A metric with no computed value earns nothing.
 */
export function newlyEarned(
  definitions: readonly AchievementDefinition[],
  values: ReadonlyMap<string, number>,
  earned: ReadonlySet<string>,
): string[] {
  return definitions
    .filter((d) => !earned.has(d.key))
    .filter((d) => (values.get(d.metric) ?? -Infinity) >= d.threshold)
    .map((d) => d.key);
}

/** An achievement just unlocked by a progress request, for the client to celebrate. */
export const unlockedAchievementSchema = z.object({
  key: stableKeySchema,
  /** #272: the language a content achievement was earned in; null for an account-wide one. */
  language: langCodeSchema.nullable(),
  group: achievementGroupSchema,
  title: z.string().min(1),
  threshold: z.number().int().min(1),
});
export type UnlockedAchievement = z.infer<typeof unlockedAchievementSchema>;

/** Achievements unlocked by a progress request; empty when none. */
export const unlockedAchievementsSchema = z.array(unlockedAchievementSchema);

/**
 * GET /me/achievements: every account-wide definition, and every per-language one for each of the
 * learner's languages, with when the learner earned it and saw it.
 */
export const achievementSchema = unlockedAchievementSchema.extend({
  earnedAt: timestampSchema.nullable(),
  /** When the client showed the celebration (FR-165: shown once); null until then. */
  seenAt: timestampSchema.nullable(),
});
export type Achievement = z.infer<typeof achievementSchema>;

export const achievementListSchema = z.object({ achievements: z.array(achievementSchema) });
export type AchievementList = z.infer<typeof achievementListSchema>;

/** POST /me/achievements/seen: the celebrations the client has shown (key and language). */
export const achievementsSeenRequestSchema = z
  .object({
    achievements: z
      .array(z.object({ key: stableKeySchema, language: langCodeSchema.nullable() }).strict())
      .min(1)
      .max(100),
  })
  .strict();
export type AchievementsSeenRequest = z.infer<typeof achievementsSeenRequestSchema>;

/** Product Spec section 9: streak milestones get a full-screen celebration. */
export function isFullScreenCelebration(a: Pick<UnlockedAchievement, 'group'>): boolean {
  return a.group === 'streak';
}
