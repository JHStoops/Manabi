import type { Queryable } from '../../db/db';
import { insertReturning, query, queryOne } from '../../db/db';
import type { ClientKind, Role } from '@manabi/core';
import type { InviteRow, PasswordResetOrigin, PasswordResetRow, SessionRow, UserRow } from './rows';

// Hand-written, parameterized SQL for the account tables. Every time comparison uses the
// database clock (now()), so expiry does not depend on the API host's clock.

export interface NewUser {
  username: string;
  email: string | null;
  /** Argon2id PHC string (NFR-10). */
  passwordHash: string;
  displayName: string;
  role: Role;
  timeZone: string;
  settings?: { [key: string]: unknown };
}

export function insertUser(db: Queryable, u: NewUser): Promise<UserRow> {
  return insertReturning<UserRow>(
    db,
    `INSERT INTO users (username, email, password_hash, display_name, role, time_zone, settings)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [u.username, u.email, u.passwordHash, u.displayName, u.role, u.timeZone, u.settings ?? {}],
  );
}

/**
 * DR-07: deletes the account. Foreign keys remove the user's sessions, progress, logs, notes,
 * study lists, follows and nudges (ON DELETE CASCADE) and anonymize their answer reports (SET NULL).
 * Returns whether a row was deleted.
 */
export async function deleteUser(db: Queryable, id: number): Promise<boolean> {
  const rows = await query<{ id: number }>(db, `DELETE FROM users WHERE id = $1 RETURNING id`, [
    id,
  ]);
  return rows.length > 0;
}

/** A user row plus whether its temporary password has expired (FR-005). */
export interface UserWithExpiry extends UserRow {
  password_expired: boolean;
}

const USER_WITH_EXPIRY = `u.*, (u.password_expires_at IS NOT NULL
                                 AND u.password_expires_at <= now()) AS password_expired`;

/**
 * Locks the user's row until the transaction ends and returns it. Password paths lock the user
 * before its password_resets rows (issue #358 review), the order an UPDATE of users then
 * markPasswordResetsUsed takes, so no two of them wait on each other in a cycle.
 */
export function lockUserById(db: Queryable, id: number): Promise<UserWithExpiry | null> {
  return queryOne<UserWithExpiry>(
    db,
    `SELECT ${USER_WITH_EXPIRY} FROM users u WHERE u.id = $1 FOR NO KEY UPDATE`,
    [id],
  );
}

/**
 * FR-003: the account a sign-in names, by username or email, ignoring case. A username cannot
 * contain '@' and an email must, so at most one account matches.
 */
export function findUserByLogin(db: Queryable, identifier: string): Promise<UserWithExpiry | null> {
  return queryOne<UserWithExpiry>(
    db,
    `SELECT ${USER_WITH_EXPIRY}
       FROM users u
      WHERE lower(u.username) = lower($1) OR lower(u.email) = lower($1)
      LIMIT 1`,
    [identifier],
  );
}

export function findUserById(db: Queryable, id: number): Promise<UserWithExpiry | null> {
  return queryOne<UserWithExpiry>(db, `SELECT ${USER_WITH_EXPIRY} FROM users u WHERE u.id = $1`, [
    id,
  ]);
}

/**
 * FR-007: updates the caller's profile; a null name leaves it as is, and `settings` merges key by key
 * into the stored object in one statement, so concurrent patches of different keys both land.
 */
export function updateProfile(
  db: Queryable,
  userId: number,
  p: { displayName: string | null; settings: object },
): Promise<UserWithExpiry | null> {
  return queryOne<UserWithExpiry>(
    db,
    `UPDATE users u
        SET display_name = COALESCE($2, display_name), settings = settings || $3::jsonb,
            updated_at = now()
      WHERE id = $1
      RETURNING ${USER_WITH_EXPIRY}`,
    [userId, p.displayName, p.settings],
  );
}

/** FR-163: whether Postgres can use this zone name in AT TIME ZONE (offsets are not names). */
export async function isKnownTimeZone(db: Queryable, zone: string): Promise<boolean> {
  const row = await queryOne<{ known: boolean }>(
    db,
    `SELECT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = $1) AS known`,
    [zone],
  );
  return row!.known;
}

/** FR-163: the learner's last-seen device zone. */
export async function setTimeZone(db: Queryable, userId: number, zone: string) {
  await query(db, `UPDATE users SET time_zone = $2, updated_at = now() WHERE id = $1`, [
    userId,
    zone,
  ]);
}

/** Replaces the hash only (a rehash with current Argon2 parameters at sign-in). */
export async function updatePasswordHash(db: Queryable, userId: number, hash: string) {
  await query(db, `UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1`, [
    userId,
    hash,
  ]);
}

/** FR-005: a password the user chose; clears any temporary-password state. */
export async function setChosenPassword(db: Queryable, userId: number, hash: string) {
  await query(
    db,
    `UPDATE users
        SET password_hash = $2, must_change_password = false, password_expires_at = NULL,
            updated_at = now()
      WHERE id = $1`,
    [userId, hash],
  );
}

/**
 * FR-005: an admin-set temporary password, which must be changed at the next sign-in and stops
 * working after `ttlDays`. Returns whether the user exists.
 */
export async function setTemporaryPassword(
  db: Queryable,
  userId: number,
  hash: string,
  ttlDays: number,
): Promise<boolean> {
  const rows = await query<{ id: number }>(
    db,
    `UPDATE users
        SET password_hash = $2, must_change_password = true,
            password_expires_at = now() + make_interval(days => $3), updated_at = now()
      WHERE id = $1
      RETURNING id`,
    [userId, hash, ttlDays],
  );
  return rows.length > 0;
}

// Sessions (FR-003, FR-004)

export function insertSession(
  db: Queryable,
  s: { userId: number; tokenHash: string; clientKind: ClientKind; ttlDays: number },
): Promise<SessionRow> {
  return insertReturning<SessionRow>(
    db,
    `INSERT INTO sessions (user_id, token_hash, client_kind, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(days => $4))
     RETURNING *`,
    [s.userId, s.tokenHash, s.clientKind, s.ttlDays],
  );
}

/** An unexpired session with its user, and whether its last-seen time is older than the throttle. */
export interface SessionWithUser extends UserWithExpiry {
  session_id: number;
  client_kind: ClientKind;
  session_expires_at: Date;
  /** True when last_seen_at is older than the touch interval, so the expiry should slide. */
  stale: boolean;
}

export function findActiveSession(
  db: Queryable,
  tokenHash: string,
  touchIntervalSeconds: number,
): Promise<SessionWithUser | null> {
  return queryOne<SessionWithUser>(
    db,
    `SELECT ${USER_WITH_EXPIRY},
            s.id AS session_id, s.client_kind, s.expires_at AS session_expires_at,
            s.last_seen_at < now() - make_interval(secs => $2) AS stale
       FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [tokenHash, touchIntervalSeconds],
  );
}

/** FR-003: slides the 30-day expiry forward from now. Returns the new expiry, or null when the session
 * was deleted meanwhile (#385). */
export async function touchSession(
  db: Queryable,
  id: number,
  ttlDays: number,
): Promise<Date | null> {
  const row = await queryOne<{ expires_at: Date }>(
    db,
    `UPDATE sessions SET last_seen_at = now(), expires_at = now() + make_interval(days => $2)
      WHERE id = $1
      RETURNING expires_at`,
    [id, ttlDays],
  );
  return row?.expires_at ?? null;
}

/** FR-004: the user's unexpired sessions, most recently used first. */
export function listSessions(db: Queryable, userId: number): Promise<SessionRow[]> {
  return query<SessionRow>(
    db,
    `SELECT * FROM sessions
      WHERE user_id = $1 AND expires_at > now()
      ORDER BY last_seen_at DESC, id DESC`,
    [userId],
  );
}

/** FR-004, NFR-14: deletes one of the user's own sessions. Returns whether it existed. */
export async function deleteSession(db: Queryable, userId: number, id: number): Promise<boolean> {
  const rows = await query<{ id: number }>(
    db,
    `DELETE FROM sessions WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, userId],
  );
  return rows.length > 0;
}

/** Ends the session a token belongs to, if any. */
export async function deleteSessionByTokenHash(db: Queryable, tokenHash: string): Promise<void> {
  await query(db, `DELETE FROM sessions WHERE token_hash = $1`, [tokenHash]);
}

/** SDD section 11: every session of the user ends (password change, disabling, reset). */
export async function deleteSessionsOfUser(db: Queryable, userId: number): Promise<number> {
  const rows = await query<{ id: number }>(
    db,
    `DELETE FROM sessions WHERE user_id = $1 RETURNING id`,
    [userId],
  );
  return rows.length;
}

// Invites (FR-001, FR-002)

export function insertInvite(
  db: Queryable,
  i: {
    tokenHash: string;
    email: string | null;
    role: Role;
    createdBy: number | null;
    ttlDays: number;
  },
): Promise<InviteRow> {
  return insertReturning<InviteRow>(
    db,
    `INSERT INTO invites (token_hash, email, role, created_by, expires_at)
     VALUES ($1, $2, $3, $4, now() + make_interval(days => $5))
     RETURNING *`,
    [i.tokenHash, i.email, i.role, i.createdBy, i.ttlDays],
  );
}

/** An invite plus whether it has expired, locked until the transaction ends. */
export interface InviteWithExpiry extends InviteRow {
  expired: boolean;
}

export function findInviteForUpdate(
  db: Queryable,
  tokenHash: string,
): Promise<InviteWithExpiry | null> {
  return queryOne<InviteWithExpiry>(
    db,
    `SELECT *, expires_at <= now() AS expired FROM invites WHERE token_hash = $1 FOR UPDATE`,
    [tokenHash],
  );
}

export async function markInviteUsed(db: Queryable, id: number, userId: number) {
  await query(db, `UPDATE invites SET used_by = $2, used_at = now() WHERE id = $1`, [id, userId]);
}

// Password resets (FR-005)

export function insertPasswordReset(
  db: Queryable,
  r: { userId: number; tokenHash: string; origin: PasswordResetOrigin; ttlMinutes: number },
): Promise<PasswordResetRow> {
  return insertReturning<PasswordResetRow>(
    db,
    `INSERT INTO password_resets (user_id, token_hash, origin, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(mins => $4))
     RETURNING *`,
    [r.userId, r.tokenHash, r.origin, r.ttlMinutes],
  );
}

/** A reset token plus whether it has expired. */
export interface PasswordResetWithExpiry extends PasswordResetRow {
  expired: boolean;
}

/** The reset token with this hash, unlocked. */
export function findPasswordReset(
  db: Queryable,
  tokenHash: string,
): Promise<PasswordResetWithExpiry | null> {
  return queryOne<PasswordResetWithExpiry>(
    db,
    `SELECT *, expires_at <= now() AS expired FROM password_resets WHERE token_hash = $1`,
    [tokenHash],
  );
}

/** The reset token with this hash, locked until the transaction ends (after its user's row). */
export function findPasswordResetForUpdate(
  db: Queryable,
  tokenHash: string,
): Promise<PasswordResetWithExpiry | null> {
  return queryOne<PasswordResetWithExpiry>(
    db,
    `SELECT *, expires_at <= now() AS expired FROM password_resets
      WHERE token_hash = $1 FOR UPDATE`,
    [tokenHash],
  );
}

/** Uses up every outstanding reset token of the user, so each link works once at most. */
export async function markPasswordResetsUsed(db: Queryable, userId: number): Promise<void> {
  await query(
    db,
    `UPDATE password_resets SET used_at = now() WHERE user_id = $1 AND used_at IS NULL`,
    [userId],
  );
}

/** FR-008, DR-07: forgets the address of the invites a deleted account accepted. */
export async function clearInviteEmailsOf(db: Queryable, userId: number): Promise<void> {
  await query(db, `UPDATE invites SET email = NULL WHERE used_by = $1`, [userId]);
}

/** DR-10: makes the export's reads one consistent snapshot; the first statement of its transaction. */
export async function readOnlySnapshot(db: Queryable): Promise<void> {
  await query(db, `SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY`);
}

// DR-10: the rows of a learner's export, by stable key and oldest first.

export function exportCourses(db: Queryable, userId: number) {
  return query<{ course: string; startedAt: Date; totalXp: number; level: number }>(
    db,
    `SELECT c.key AS course, e.started_at AS "startedAt", e.total_xp AS "totalXp", e.level
       FROM enrollments e JOIN courses c ON c.id = e.course_id
      WHERE e.user_id = $1 ORDER BY e.started_at, c.key`,
    [userId],
  );
}

export function exportLessonProgress(db: Queryable, userId: number) {
  return query<{ lesson: string; completedAt: Date; bestAccuracy: number; timesCompleted: number }>(
    db,
    `SELECT l.key AS lesson, p.completed_at AS "completedAt", p.best_accuracy AS "bestAccuracy",
            p.times_completed AS "timesCompleted"
       FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id
      WHERE p.user_id = $1 ORDER BY p.completed_at, l.key`,
    [userId],
  );
}

/** FR-257: the rounds done of lessons not completed yet. */
export function exportLessonRounds(db: Queryable, userId: number) {
  return query<{ lesson: string; roundsDone: number; updatedAt: Date }>(
    db,
    `SELECT l.key AS lesson, r.rounds_done AS "roundsDone", r.updated_at AS "updatedAt"
       FROM lesson_rounds r JOIN lessons l ON l.id = r.lesson_id
      WHERE r.user_id = $1 ORDER BY r.updated_at, l.key`,
    [userId],
  );
}

export function exportItemStages(db: Queryable, userId: number) {
  return query<{
    item: string;
    facet: string;
    stage: number;
    dueAt: Date | null;
    lastReviewedAt: Date | null;
    correctCount: number;
    wrongCount: number;
  }>(
    db,
    `SELECT i.key AS item, p.facet, p.stage, p.due_at AS "dueAt",
            p.last_reviewed_at AS "lastReviewedAt", p.correct_count AS "correctCount",
            p.wrong_count AS "wrongCount"
       FROM item_progress p JOIN items i ON i.id = p.item_id
      WHERE p.user_id = $1 ORDER BY i.key, p.facet`,
    [userId],
  );
}

export function exportXpHistory(db: Queryable, userId: number) {
  return query<{
    course: string;
    amount: number;
    baseAmount: number;
    multiplier: number;
    reason: string;
    earnedAt: Date;
    localDate: string;
  }>(
    db,
    `SELECT c.key AS course, x.amount, x.base_amount AS "baseAmount",
            x.multiplier::float8 AS multiplier, x.reason, x.earned_at AS "earnedAt",
            x.local_date::text AS "localDate"
       FROM xp_events x JOIN courses c ON c.id = x.course_id
      WHERE x.user_id = $1 ORDER BY x.earned_at, x.id`,
    [userId],
  );
}

export function exportNotes(db: Queryable, userId: number) {
  return query<{ item: string; body: string; updatedAt: Date }>(
    db,
    `SELECT i.key AS item, n.body, n.updated_at AS "updatedAt"
       FROM user_notes n JOIN items i ON i.id = n.item_id
      WHERE n.user_id = $1 ORDER BY i.key`,
    [userId],
  );
}

/** FR-250: the learner's study lists with their item keys, oldest list first. */
export function exportStudyLists(db: Queryable, userId: number) {
  return query<{ course: string; name: string; createdAt: Date; items: string[] }>(
    db,
    `SELECT c.key AS course, l.name, l.created_at AS "createdAt",
            -- text[]: pg returns an array of the stable_key domain as an unparsed string.
            ARRAY(SELECT i.key::text FROM study_list_items li JOIN items i ON i.id = li.item_id
                   WHERE li.list_id = l.id ORDER BY li.added_at, i.key) AS items
       FROM study_lists l JOIN courses c ON c.id = l.course_id
      WHERE l.user_id = $1 ORDER BY l.created_at, l.id`,
    [userId],
  );
}

/** FR-253: how far the learner has read each story, by story key. */
export function exportStoryProgress(db: Queryable, userId: number) {
  return query<{ story: string; position: number; updatedAt: Date }>(
    db,
    `SELECT st.key AS story, p.position, p.updated_at AS "updatedAt"
       FROM story_progress p JOIN stories st ON st.id = p.story_id
      WHERE p.user_id = $1 ORDER BY st.key`,
    [userId],
  );
}
