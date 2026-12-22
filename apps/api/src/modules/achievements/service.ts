import type { Pool } from 'pg';
import {
  PER_LANGUAGE_FAMILIES,
  achievementGroupSchema,
  achievementItemTypes,
  metricAppliesTo,
  newlyEarned,
  parseMetric,
} from '@manabi/core';
import type {
  AchievementList,
  AchievementsSeenRequest,
  LanguagePlugin,
  MetricFamily,
  UnlockedAchievement,
} from '@manabi/core';
import type { Queryable } from '../../db/db';
import { languagePlugins } from '../../plugins';
import type { ScopedUserId } from '../auth/service';
import { weekOf } from '../social/service';
import * as q from './queries';

// FR-165, SDD section 7: the achievements engine. Definitions are data (a metric and a
// threshold). After a progress transaction writes its changes, it calls `evaluateAchievements`
// with the metric families it could have changed; only those metrics are recomputed, and newly
// met definitions are inserted in the same transaction, so an unlock commits or rolls back with
// the progress that earned it.
// #272: per-language definitions are counted, and earned, in the language of the course the
// progress was made in; account-wide ones across all of the learner's courses.

/** Metric families each progress transaction can change. */
export const LESSON_METRICS: readonly MetricFamily[] = [
  'streak_days',
  'xp_in_week',
  'perfect_lessons',
  'familiar_items',
  'learned_items',
  'sections_completed',
  'levels_completed',
  'characters_drawn',
];
export const TEST_OUT_METRICS: readonly MetricFamily[] = [
  'streak_days',
  'xp_in_week',
  'familiar_items',
  'learned_items',
  'sections_completed',
  'levels_completed',
  'characters_drawn',
];
export const REVIEW_METRICS: readonly MetricFamily[] = [
  'streak_days',
  'xp_in_week',
  'reviews_in_day',
  'familiar_items',
];

interface Language {
  language: string;
  plugin: LanguagePlugin;
}

function computeMetric(
  db: Queryable,
  userId: number,
  metric: string,
  { language, plugin }: Language,
): Promise<number> | null {
  const parsed = parseMetric(metric);
  if (!parsed) return null;
  const types = achievementItemTypes(plugin, parsed.arg ?? '');
  switch (parsed.family) {
    case 'streak_days':
      return q.streakDays(db, userId);
    case 'familiar_items':
      return q.familiarItems(db, userId, language, types);
    case 'learned_items':
      return q.learnedItems(db, userId, language, types);
    case 'sections_completed':
      return q.sectionsCompleted(db, userId, language);
    case 'levels_completed':
      return q.levelsCompleted(db, userId, language);
    case 'perfect_lessons':
      return q.perfectLessons(db, userId);
    case 'reviews_in_day':
      return q.reviewsInDay(db, userId);
    case 'xp_in_week':
      return weekOf(db).then((week) => q.xpInWeek(db, userId, week));
    case 'characters_drawn':
      return q.charactersDrawn(db, userId, language);
  }
}

const toUnlocked = (row: q.DefinitionRow): UnlockedAchievement => ({
  key: row.key,
  language: row.language,
  group: achievementGroupSchema.parse(row.group_key),
  title: row.title,
  threshold: row.threshold,
});

/**
 * FR-165: inside the caller's progress transaction, recomputes the metrics of the given families
 * that some unearned definition uses and records each definition now met. Per-language ones are
 * counted and earned in the language of `courseId`, the course the progress was made in (#272).
 * Idempotent: an unlock is inserted once (the unique key), and only rows this call inserted are
 * returned.
 */
export async function evaluateAchievements(
  db: Queryable,
  userId: number,
  families: readonly MetricFamily[],
  courseId: number,
): Promise<UnlockedAchievement[]> {
  if (families.length === 0) return [];
  const course = await q.courseLanguage(db, courseId);
  if (!course) throw new Error(`Course ${courseId} not found`);
  const scope = { language: course.language, plugin: languagePlugins.get(course.plugin) };
  await q.lockLearnerAchievements(db, userId);
  const definitions = (
    await q.listUnearnedDefinitions(db, userId, families, scope.language, PER_LANGUAGE_FAMILIES)
  ).filter((d) => d.language === null || metricAppliesTo(d.metric, scope.plugin));
  if (definitions.length === 0) return [];
  const values = new Map<string, number>();
  for (const metric of new Set(definitions.map((d) => d.metric))) {
    const value = computeMetric(db, userId, metric, scope);
    // A metric the engine does not know (a definition added ahead of its code) earns nothing.
    if (value) values.set(metric, await value);
  }
  const met = new Set(newlyEarned(definitions, values, new Set()));
  const unlocked: UnlockedAchievement[] = [];
  for (const row of definitions) {
    if (met.has(row.key) && (await q.insertUserAchievement(db, userId, row.key, row.language))) {
      unlocked.push(toUnlocked(row));
    }
  }
  return unlocked;
}

/** FR-165: inside the lesson-completion transaction, records the characters drawn from memory. */
export function recordDrawnCharacters(db: Queryable, userId: number, itemKeys: readonly string[]) {
  return q.insertDrawnCharacters(db, userId, [...new Set(itemKeys)]);
}

/**
 * GET /me/achievements: every definition, earned or not; per-language ones once per language,
 * leaving out those that cannot apply to the language (no character study, say) unless earned.
 */
export async function listAchievements(db: Pool, userId: ScopedUserId): Promise<AchievementList> {
  const rows = await q.listForUser(db, userId, PER_LANGUAGE_FAMILIES);
  return {
    achievements: rows
      .filter(
        (row) =>
          row.earned_at !== null ||
          row.plugin === null ||
          metricAppliesTo(row.metric, languagePlugins.get(row.plugin)),
      )
      .map((row) => ({
        ...toUnlocked(row),
        earnedAt: row.earned_at?.toISOString() ?? null,
        seenAt: row.seen_at?.toISOString() ?? null,
      })),
  };
}

/** FR-165: the client has shown these celebrations; they are not shown again. */
export async function markSeen(
  db: Pool,
  userId: ScopedUserId,
  unlocks: AchievementsSeenRequest['achievements'],
): Promise<AchievementList> {
  await q.markSeen(db, userId, unlocks);
  return listAchievements(db, userId);
}
