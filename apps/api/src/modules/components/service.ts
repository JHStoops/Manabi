import type { Pool } from 'pg';
import type { ComponentDetail, ComponentList, LanguagePlugin } from '@manabi/core';
import { AppError } from '../../errors';
import type { ScopedUserId } from '../auth/service';
import { enrolledCourse, toItem } from '../lessons/service';
import * as q from './queries';

// Study kanji by component (FR-248): a course's components and a component's family with the
// learner's stages. Only for a plugin with character study (FR-241); none otherwise.

const named = (plugin: LanguagePlugin, component: string) => {
  const info = plugin.componentInfo?.(component);
  return { component, name: info?.name ?? null, meaning: info?.meaning ?? null };
};

export async function listComponents(
  db: Pool,
  userId: ScopedUserId,
  courseId: number,
): Promise<ComponentList> {
  const { plugin } = await enrolledCourse(db, userId, courseId);
  if (!plugin.features.characterStudy) return { components: [] };
  const rows = await q.listComponents(db, userId, courseId);
  return { components: rows.map((r) => ({ ...r, ...named(plugin, r.component) })) };
}

/** A component with no active family in the course, or without character study, is not found. */
export async function getComponent(
  db: Pool,
  userId: ScopedUserId,
  courseId: number,
  component: string,
): Promise<ComponentDetail> {
  const { plugin } = await enrolledCourse(db, userId, courseId);
  const family = plugin.features.characterStudy
    ? await q.listFamily(db, userId, courseId, component)
    : [];
  if (family.length === 0) throw new AppError('not_found', 'Component not found');
  return {
    ...named(plugin, component),
    learned: family.filter((f) => f.learned).length,
    total: family.length,
    members: family.map((f) => ({ item: toItem(f), stage: f.stage, taught: f.taught })),
  };
}
