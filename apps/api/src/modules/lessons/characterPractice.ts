import type { Pool } from 'pg';
import {
  CHARACTER_PRACTICE_MIN,
  characterPracticeSessionSchema,
  characterPracticeStateSchema,
} from '@manabi/core';
import type {
  CharacterPracticeCompletion,
  CharacterPracticeList,
  CharacterPracticeScript,
  CharacterPracticeSession,
} from '@manabi/core';
import { withTransaction } from '../../db/db';
import type { Queryable } from '../../db/db';
import { AppError } from '../../errors';
import type { ScopedUserId } from '../auth/service';
import { finishPractice, practisedCourse } from './completion';
import type { Finishing } from './completion';
import { drawingOn, toItem } from './exercises';
import { buildItemSetState } from './itemSessions';
import { enrolledCourse } from './practiceModes';
import * as q from './queries';

// Practice on the characters the learner has learned (FR-252).

/**
 * FR-252: a character practice session is stored as a practice mode session whose mode is this
 * prefix and the script id (no migration); a plugin's mode id never has a colon.
 */
export const CHARACTER_MODE = 'characters:';

/** FR-252: the learned active characters of the plugin's script in the course. */
async function learnedCharacters(
  db: Queryable,
  userId: number,
  courseId: number,
  script: CharacterPracticeScript,
): Promise<q.PracticeItemRow[]> {
  return (await q.listLearnedPracticeItems(db, userId, courseId, script.itemType)).filter((row) =>
    script.includes(toItem(row)),
  );
}

/** FR-252: the course plugin's character practice scripts with learned counts; none if it has none. */
export async function listCharacterPractice(
  db: Pool,
  userId: ScopedUserId,
  courseId: number,
): Promise<CharacterPracticeList> {
  const { plugin } = await enrolledCourse(db, userId, courseId);
  return {
    scripts: await Promise.all(
      (plugin.characterPractice ?? []).map(async (script) => ({
        id: script.id,
        title: script.title,
        learned: (await learnedCharacters(db, userId, courseId, script)).length,
      })),
    ),
  };
}

/**
 * FR-252, FR-050: the learner's unexpired character practice session on the script, or a new one
 * of 10 exercises on a random set of learned characters, with the learned set as choice
 * distractors. 404 for a script the plugin does not list; 409 below CHARACTER_PRACTICE_MIN.
 */
export async function startCharacterPracticeSession(
  db: Pool,
  userId: ScopedUserId,
  courseId: number,
  scriptId: string,
): Promise<CharacterPracticeSession> {
  const { course, plugin } = await enrolledCourse(db, userId, courseId);
  const script = plugin.characterPractice?.find((s) => s.id === scriptId);
  if (!script) throw new AppError('not_found', 'Script not found');
  const mode = CHARACTER_MODE + script.id;
  const row = await withTransaction(db, async (client) => {
    await q.lockPracticeModeSessions(client, userId, courseId, mode);
    const open = await q.resumeOpenPracticeModeSession(client, userId, courseId, mode, []);
    if (open) return open;
    const learned = await learnedCharacters(client, userId, courseId, script);
    if (learned.length < CHARACTER_PRACTICE_MIN) {
      throw new AppError(
        'conflict',
        `Learn at least ${CHARACTER_PRACTICE_MIN} ${script.title} characters to practise them`,
      );
    }
    const state = await buildItemSetState(
      client,
      // FR-252: a random set, not due ones first (practice never answers reviews).
      learned.map((row) => ({ ...row, due: false })),
      await drawingOn(client, userId),
      'These characters have no practice exercises yet',
      learned.map(toItem),
    );
    return q.insertPracticeModeSession(
      client,
      userId,
      courseId,
      mode,
      characterPracticeStateSchema.parse({ ...state, script: script.id }),
    );
  });
  return characterPracticeSessionSchema.parse({
    ...characterPracticeStateSchema.parse(row.state),
    id: row.id,
    courseId,
    title: script.title,
    expiresAt: row.expires_at.toISOString(),
    plugin: course.plugin,
  });
}

/**
 * FR-252: completes a character practice session: re-graded, drill XP, and (as for a practice
 * mode, #290) no review answers, review entries or path progress: practice never moves a stage.
 */
export async function completeCharacterPractice(
  finishing: Finishing,
): Promise<CharacterPracticeCompletion> {
  const { exercises, script } = characterPracticeStateSchema.parse(finishing.session.state);
  const done = await finishPractice(finishing, {
    ...(await practisedCourse(finishing)),
    exercises,
  });
  return { script, ...done };
}
