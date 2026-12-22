import type { Pool } from 'pg';
import { learnerSettingsSchema, newPasswordSchema, usernameSchema } from '@manabi/core';
import type {
  AcceptInviteRequest,
  AccountExport,
  ChangePasswordRequest,
  DeleteMeRequest,
  ClientKind,
  LoginRequest,
  PasswordResetConfirm,
  PasswordResetRequest,
  UpdateMeRequest,
  Role,
  Session,
  User,
} from '@manabi/core';
import type { Queryable } from '../../db/db';
import { withTransaction } from '../../db/db';
import type { SmtpConfig } from '../../config';
import { AppError } from '../../errors';
import type { Mail } from '../../mailer';
import type { AttemptLimiter } from '../../rateLimit';
import { ipKey } from '../../rateLimit';
import {
  passwordProblem,
  hashPassword,
  needsRehash,
  verifyDummyPassword,
  verifyPassword,
} from './passwords';
import { lockEnabledAdmins } from '../admin/queries';
import * as q from './queries';
import type { InviteRow, SessionRow, UserRow } from './rows';
import { hashToken, newToken } from './tokens';

/** FR-003: a session lasts 30 days from its last use. */
export const SESSION_TTL_DAYS = 30;
/**
 * The sliding expiry moves at most once per this interval, so an active session costs one write
 * an hour rather than one per request. The expiry is therefore exact to within an hour.
 */
export const SESSION_TOUCH_INTERVAL_SECONDS = 60 * 60;
/** Product Spec section 11: invites expire after 7 days unless the admin picks otherwise. */
export const INVITE_TTL_DAYS = 7;
/** SDD section 11: an admin-set temporary password expires after 7 days. */
export const TEMP_PASSWORD_TTL_DAYS = 7;
/** FR-005: an emailed reset link works for an hour. */
export const PASSWORD_RESET_TTL_MINUTES = 60;

/** A link into the web app, such as `/invite#<token>` (FR-002) or `/reset-password#<token>`. Tokens live in the fragment so they never reach server or proxy logs (#349). */
export function appLink(publicUrl: string, path: string): string {
  return `${publicUrl.replace(/\/+$/, '')}${path}`;
}

declare const scopedUserIdBrand: unique symbol;

/**
 * NFR-14: the id of the user making the request, taken from their session. Services that read or
 * change one user's data take this type rather than a plain number, so an id from a path,
 * query or body cannot be passed by accident; only the auth guard creates one.
 */
export type ScopedUserId = number & { readonly [scopedUserIdBrand]: true };

/** Who is making a request: their session and account, as of this request. */
export interface AuthContext {
  userId: ScopedUserId;
  user: UserRow;
  sessionId: number;
  clientKind: ClientKind;
}

/** A newly issued session: the raw token goes to the client once and is never stored. */
export interface IssuedSession {
  user: User;
  token: string;
  clientKind: ClientKind;
}

/** The API shape of a user row (no password hash). */
export function toUser(row: UserRow): User {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    mustChangePassword: row.must_change_password,
    timeZone: row.time_zone,
    settings: learnerSettingsSchema.parse(row.settings),
    disabledAt: row.disabled_at?.toISOString() ?? null,
  };
}

function toSession(row: SessionRow, currentId: number): Session {
  return {
    id: row.id,
    clientKind: row.client_kind,
    createdAt: row.created_at.toISOString(),
    lastSeenAt: row.last_seen_at.toISOString(),
    expiresAt: row.expires_at.toISOString(),
    current: row.id === currentId,
  };
}

/** NFR-12: records an attempt or refuses the request with 429. */
function limit(limiter: AttemptLimiter, keys: string[]): void {
  const result = limiter.attempt(keys);
  if (!result.allowed) {
    throw new AppError('rate_limited', 'Too many attempts; try again later', {
      retryAfterSeconds: result.retryAfterSeconds,
    });
  }
}

/** SDD section 11: a new password must not be common or the username. Zod checks the length. */
function checkNewPassword(password: string, username: string, field: string): void {
  const problem = passwordProblem(password, username);
  if (problem) {
    throw new AppError('validation_failed', problem, [
      { location: 'body', path: [field], message: problem },
    ]);
  }
}

async function issueSession(
  db: Queryable,
  userId: number,
  clientKind: ClientKind,
): Promise<string> {
  const token = newToken();
  await q.insertSession(db, {
    userId,
    tokenHash: hashToken(token),
    clientKind,
    ttlDays: SESSION_TTL_DAYS,
  });
  return token;
}

const BAD_LOGIN = 'Wrong username, email or password';

/**
 * FR-003: signs in by username or email. Every failure takes about as long as checking a
 * password, so the response does not reveal whether the account exists. Only someone who gave
 * the right password learns that the account is disabled or its temporary password expired.
 */
export async function login(
  db: Queryable,
  limiter: AttemptLimiter,
  ip: string,
  body: LoginRequest,
  previousToken?: string,
): Promise<IssuedSession> {
  // NFR-12: per IP and per name as typed, ignoring case. Not per resolved account: keying by
  // account would let a caller discover which email belongs to which username by watching
  // their counts move together.
  limit(limiter, [`login:ip:${ipKey(ip)}`, `login:name:${body.identifier.toLowerCase()}`]);
  const user = await q.findUserByLogin(db, body.identifier);

  const ok = user
    ? await verifyPassword(user.password_hash, body.password)
    : await verifyDummyPassword(body.password);
  if (!user || !ok) throw new AppError('unauthenticated', BAD_LOGIN);
  if (user.disabled_at) {
    throw new AppError('unauthenticated', 'This account is disabled', {
      reason: 'account_disabled',
    });
  }
  if (user.password_expired) {
    throw new AppError('unauthenticated', 'This temporary password has expired', {
      reason: 'temporary_password_expired',
    });
  }
  if (needsRehash(user.password_hash)) {
    await q.updatePasswordHash(db, user.id, await hashPassword(body.password));
  }
  const token = await issueSession(db, user.id, body.clientKind);
  // Signing in again from a browser that still holds a session replaces that session.
  if (previousToken) await q.deleteSessionByTokenHash(db, hashToken(previousToken));
  return { user: toUser(user), token, clientKind: body.clientKind };
}

function inviteProblem(invite: (InviteRow & { expired: boolean }) | null): string | null {
  if (!invite) return 'invalid';
  if (invite.revoked_at) return 'revoked';
  if (invite.used_at) return 'used';
  if (invite.expired) return 'expired';
  return null;
}

/** Unique indexes on users whose violation means the client chose a taken name or email. */
const TAKEN: Record<string, string> = {
  users_username_key: 'username',
  users_email_key: 'email',
};

/**
 * FR-001: creates an account from a valid, unexpired, unused, unrevoked invite, marks the invite
 * used and signs the new user in, all in one transaction. The invite row is locked, so two
 * requests with the same token cannot both succeed.
 */
export async function acceptInvite(
  pool: Pool,
  limiter: AttemptLimiter,
  ip: string,
  body: AcceptInviteRequest,
  timeZoneHeader: unknown,
): Promise<IssuedSession> {
  limit(limiter, [`invite:ip:${ipKey(ip)}`, `invite:name:${body.username.toLowerCase()}`]);
  checkNewPassword(body.password, body.username, 'password');
  // Hashing takes tens of milliseconds; do it before the transaction locks the invite.
  const passwordHash = await hashPassword(body.password);
  const timeZone = (await knownTimeZone(pool, timeZoneHeader)) ?? 'UTC';

  return withTransaction(pool, async (client) => {
    const invite = await q.findInviteForUpdate(client, hashToken(body.token));
    const problem = inviteProblem(invite);
    if (problem || !invite) {
      throw new AppError('not_found', 'This invite link is not valid', { reason: problem });
    }
    let user: UserRow;
    try {
      user = await q.insertUser(client, {
        username: body.username,
        email: invite.email ?? body.email ?? null,
        passwordHash,
        displayName: body.displayName,
        role: invite.role,
        timeZone,
        settings: { dailyGoal: body.dailyGoal },
      });
    } catch (err) {
      const e = err as { code?: string; constraint?: string };
      const field = e.code === '23505' && e.constraint ? TAKEN[e.constraint] : undefined;
      if (field) throw new AppError('conflict', `That ${field} is already taken`, { field });
      throw err;
    }
    await q.markInviteUsed(client, invite.id, user.id);
    const token = await issueSession(client, user.id, body.clientKind);
    return { user: toUser(user), token, clientKind: body.clientKind };
  });
}

/**
 * FR-009: creates an admin account from the server's command line (`manabi create-admin`), with
 * the same username and password rules as sign-up. The time zone is the server's (`TZ`).
 */
export async function createAdmin(pool: Pool, username: string, password: string): Promise<User> {
  const name = usernameSchema.safeParse(username);
  if (!name.success) throw new AppError('validation_failed', 'Invalid username');
  const length = newPasswordSchema.safeParse(password);
  if (!length.success) {
    throw new AppError('validation_failed', length.error.issues[0]?.message ?? 'Invalid password');
  }
  checkNewPassword(password, username, 'password');
  try {
    const user = await q.insertUser(pool, {
      username,
      email: null,
      passwordHash: await hashPassword(password),
      displayName: username,
      role: 'admin',
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    return toUser(user);
  } catch (err) {
    if ((err as { constraint?: string }).constraint === 'users_username_key') {
      throw new AppError('conflict', 'That username is already taken');
    }
    throw err;
  }
}

/**
 * IF-06: the session a token belongs to, or null when it is unknown, expired, or its account is
 * disabled or holds an expired temporary password. Slides the expiry forward at most once per
 * SESSION_TOUCH_INTERVAL_SECONDS; `renewedUntil` is the new expiry when it moved.
 */
export async function authenticate(
  db: Queryable,
  token: string,
): Promise<{ context: AuthContext; renewedUntil: Date | null } | null> {
  const row = await q.findActiveSession(db, hashToken(token), SESSION_TOUCH_INTERVAL_SECONDS);
  if (!row || row.disabled_at || row.password_expired) return null;
  const renewedUntil = row.stale
    ? await q.touchSession(db, row.session_id, SESSION_TTL_DAYS)
    : null;
  // #385: the session was deleted between the lookup and the touch.
  if (row.stale && !renewedUntil) return null;
  const { session_id, client_kind, session_expires_at, stale, password_expired, ...user } = row;
  void session_expires_at;
  void stale;
  void password_expired;
  return {
    context: {
      userId: user.id as ScopedUserId,
      user,
      sessionId: session_id,
      clientKind: client_kind,
    },
    renewedUntil,
  };
}

/**
 * FR-163: the zone a request's time-zone header names, when Postgres knows it. Unknown names
 * (legacy ones on a database without tzdata-legacy, junk) and offsets such as '+05:00', which
 * Postgres would read with the opposite sign, give null.
 */
export async function knownTimeZone(db: Queryable, header: unknown): Promise<string | null> {
  if (typeof header !== 'string' || header.length > 64) return null;
  return (await q.isKnownTimeZone(db, header)) ? header : null;
}

// Header values the database rejected, so a device sending one costs a lookup only once.
// The set is cleared after an hour so a zone Postgres gains later is not rejected until restart.
const rejectedZones = new Set<string>();
let rejectedZonesSince = Date.now();

/** FR-163: keeps the learner's stored zone in step with the device they use. */
export async function followDeviceTimeZone(db: Queryable, auth: AuthContext, header: unknown) {
  if (header === auth.user.time_zone) return;
  if (Date.now() - rejectedZonesSince > 3_600_000) {
    rejectedZones.clear();
    rejectedZonesSince = Date.now();
  }
  if (typeof header === 'string' && rejectedZones.has(header)) return;
  const zone = await knownTimeZone(db, header);
  if (!zone) {
    // Only string headers up to 64 characters reach the database, so the set stays small per entry.
    if (typeof header === 'string' && header.length <= 64) {
      if (rejectedZones.size >= 1000) rejectedZones.clear();
      rejectedZones.add(header);
    }
    return;
  }
  await q.setTimeZone(db, auth.userId, zone);
  auth.user.time_zone = zone;
}

/** FR-004: signs out the current session. */
export async function logout(db: Queryable, auth: AuthContext): Promise<void> {
  await q.deleteSession(db, auth.userId, auth.sessionId);
}

/** FR-004: the caller's own active sessions. */
export async function listSessions(db: Queryable, auth: AuthContext): Promise<Session[]> {
  const rows = await q.listSessions(db, auth.userId);
  return rows.map((row) => toSession(row, auth.sessionId));
}

/** FR-004, NFR-14: revokes one of the caller's sessions; another user's id is simply not found. */
export async function revokeSession(
  db: Queryable,
  auth: AuthContext,
  sessionId: number,
): Promise<void> {
  if (!(await q.deleteSession(db, auth.userId, sessionId))) {
    throw new AppError('not_found', 'Session not found');
  }
}

/**
 * FR-005, SDD section 11: replaces the password after checking the current one, clears any
 * temporary-password state, uses up outstanding reset links and revokes every session of the
 * account. The caller gets a new
 * session of the same client kind, so changing the password does not sign them out.
 */
export async function changePassword(
  pool: Pool,
  limiter: AttemptLimiter,
  ip: string,
  auth: AuthContext,
  body: ChangePasswordRequest,
): Promise<IssuedSession> {
  limit(limiter, [`password:ip:${ipKey(ip)}`, `password:user:${auth.userId}`]);
  const current = await q.findUserById(pool, auth.userId);
  if (!current) throw new AppError('unauthenticated', 'Not signed in');
  if (!(await verifyPassword(current.password_hash, body.currentPassword))) {
    throw new AppError('validation_failed', 'The current password is wrong', [
      { location: 'body', path: ['currentPassword'], message: 'The current password is wrong' },
    ]);
  }
  if (body.newPassword === body.currentPassword) {
    const message = 'Choose a password different from the current one';
    throw new AppError('validation_failed', message, [
      { location: 'body', path: ['newPassword'], message },
    ]);
  }
  checkNewPassword(body.newPassword, current.username, 'newPassword');
  const passwordHash = await hashPassword(body.newPassword);

  return withTransaction(pool, async (client) => {
    // The users row first, then password_resets: the order confirmPasswordReset locks them in.
    await q.setChosenPassword(client, auth.userId, passwordHash);
    // An older emailed reset link must not override the password just chosen (issue #358).
    await q.markPasswordResetsUsed(client, auth.userId);
    await q.deleteSessionsOfUser(client, auth.userId);
    const token = await issueSession(client, auth.userId, auth.clientKind);
    const user = await q.findUserById(client, auth.userId);
    return { user: toUser(user!), token, clientKind: auth.clientKind };
  });
}

/** GET /me: the caller's account as of this request. */
export function me(auth: AuthContext): User {
  return toUser(auth.user);
}

/** FR-007, NFR-14: PATCH /me changes only the caller's own row. */
export async function updateMe(
  db: Queryable,
  auth: AuthContext,
  body: UpdateMeRequest,
): Promise<User> {
  const row = await q.updateProfile(db, auth.userId, {
    displayName: body.displayName ?? null,
    settings: body.settings ?? {},
  });
  if (!row) throw new AppError('unauthenticated', 'Not signed in');
  return toUser(row);
}

const iso = (d: Date | null) => d?.toISOString() ?? null;

/** FR-008, DR-10, NFR-14: the caller's own data as documented in docs/export-format.md. */
export async function exportMe(pool: Pool, auth: AuthContext): Promise<AccountExport> {
  const user = toUser(auth.user);
  // One snapshot, so XP totals match the XP history even while a lesson completes elsewhere.
  const { courses, lessons, lessonRounds, stages, xp, notes, lists, stories } =
    await withTransaction(pool, async (db) => {
      await q.readOnlySnapshot(db);
      return {
        courses: await q.exportCourses(db, auth.userId),
        lessons: await q.exportLessonProgress(db, auth.userId),
        lessonRounds: await q.exportLessonRounds(db, auth.userId),
        stages: await q.exportItemStages(db, auth.userId),
        xp: await q.exportXpHistory(db, auth.userId),
        notes: await q.exportNotes(db, auth.userId),
        lists: await q.exportStudyLists(db, auth.userId),
        stories: await q.exportStoryProgress(db, auth.userId),
      };
    });
  return {
    format: 'manabi-export',
    version: 4,
    exportedAt: new Date().toISOString(),
    profile: {
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      role: user.role,
      timeZone: user.timeZone,
      createdAt: auth.user.created_at.toISOString(),
    },
    settings: user.settings,
    courses: courses.map((c) => ({ ...c, startedAt: c.startedAt.toISOString() })),
    lessonProgress: lessons.map((l) => ({ ...l, completedAt: l.completedAt.toISOString() })),
    lessonRounds: lessonRounds.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() })),
    itemStages: stages.map((s) => ({
      ...s,
      dueAt: iso(s.dueAt),
      lastReviewedAt: iso(s.lastReviewedAt),
    })),
    xpHistory: xp.map((x) => ({ ...x, earnedAt: x.earnedAt.toISOString() })),
    notes: notes.map((n) => ({ ...n, updatedAt: n.updatedAt.toISOString() })),
    studyLists: lists.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
    storyProgress: stories.map((p) => ({ ...p, updatedAt: p.updatedAt.toISOString() })),
  };
}

/**
 * FR-008, DR-07: deletes the caller's account after checking the password. Foreign keys remove
 * everything that references the user and anonymize their answer reports (see `deleteUser`).
 * The only enabled admin cannot delete themselves (owner decision on #74). FR-008's "all personal
 * data" also covers the email address on the invite the account accepted.
 */
export async function deleteMe(
  pool: Pool,
  limiter: AttemptLimiter,
  ip: string,
  auth: AuthContext,
  body: DeleteMeRequest,
): Promise<void> {
  limit(limiter, [`password:ip:${ipKey(ip)}`, `password:user:${auth.userId}`]);
  if (!(await verifyPassword(auth.user.password_hash, body.password))) {
    throw new AppError('validation_failed', 'The password is wrong', [
      { location: 'body', path: ['password'], message: 'The password is wrong' },
    ]);
  }
  await withTransaction(pool, async (client) => {
    // FR-200's rule: a disabled admin cannot sign in, so it does not count.
    if (
      auth.user.role === 'admin' &&
      !(await lockEnabledAdmins(client)).some((id) => id !== auth.userId)
    ) {
      throw new AppError('conflict', 'Make another admin before deleting the only admin account');
    }
    await q.clearInviteEmailsOf(client, auth.userId);
    await q.deleteUser(client, auth.userId);
  });
}

// Admin operations used by the admin console (#23), which adds their routes. They live here
// because they write the same tables and token formats as sign-in.

/** FR-002: a new invite; the raw token goes into the link and is never stored. */
export async function createInvite(
  db: Queryable,
  options: { email: string | null; role: Role; createdBy: number | null; ttlDays?: number },
): Promise<{ token: string; invite: InviteRow }> {
  const token = newToken();
  const invite = await q.insertInvite(db, {
    tokenHash: hashToken(token),
    email: options.email,
    role: options.role,
    createdBy: options.createdBy,
    ttlDays: options.ttlDays ?? INVITE_TTL_DAYS,
  });
  return { token, invite };
}

/**
 * FR-005, FR-200: sets an admin-chosen temporary password that must be changed at the next
 * sign-in and expires after 7 days, and signs the account out everywhere. Returns whether the
 * user exists.
 */
export async function setTemporaryPassword(
  pool: Pool,
  userId: number,
  password: string,
): Promise<boolean> {
  const passwordHash = await hashPassword(password);
  return withTransaction(pool, async (client) => {
    // The users row first, then password_resets: the order confirmPasswordReset locks them in.
    if (!(await q.setTemporaryPassword(client, userId, passwordHash, TEMP_PASSWORD_TTL_DAYS))) {
      return false;
    }
    await q.deleteSessionsOfUser(client, userId);
    // An older emailed reset link must not override the admin's temporary password.
    await q.markPasswordResetsUsed(client, userId);
    return true;
  });
}

/** IF-10: the error a feature that needs email returns when no SMTP server is configured. */
export function emailNotConfigured(): AppError {
  return new AppError('service_unavailable', 'Email is not set up on this server', {
    reason: 'email_not_configured',
  });
}

/**
 * FR-005: makes a reset token for the account a username or email names and returns the email to
 * send, or null when there is no such enabled account with an address. The caller answers the
 * same either way and sends the email in the background, so the response does not reveal
 * whether the account exists.
 */
export async function requestPasswordReset(
  db: Queryable,
  limiter: AttemptLimiter,
  ip: string,
  smtp: SmtpConfig | null,
  publicUrl: string,
  body: PasswordResetRequest,
): Promise<Mail | null> {
  if (!smtp) throw emailNotConfigured();
  limit(limiter, [`reset:ip:${ipKey(ip)}`, `reset:name:${body.identifier.toLowerCase()}`]);
  const user = await q.findUserByLogin(db, body.identifier);
  if (!user?.email || user.disabled_at) return null;
  const token = newToken();
  await q.insertPasswordReset(db, {
    userId: user.id,
    tokenHash: hashToken(token),
    origin: 'email',
    ttlMinutes: PASSWORD_RESET_TTL_MINUTES,
  });
  return {
    to: user.email,
    subject: 'Reset your Manabi password',
    text:
      `Hello ${user.display_name},\n\n` +
      `Someone asked to reset the password of your Manabi account (${user.username}). ` +
      `To choose a new password, open this link within an hour:\n\n` +
      `${appLink(publicUrl, `/reset-password#${token}`)}\n\n` +
      `If you did not ask for this, ignore this email; your password stays the same.\n`,
  };
}

/** FR-005: why a reset link cannot be used, or null when it can. */
function resetProblem(
  reset: q.PasswordResetWithExpiry | null,
  user: q.UserWithExpiry | null,
): string | null {
  if (!reset || !user) return 'invalid';
  if (reset.used_at) return 'used';
  if (reset.expired) return 'expired';
  if (user.disabled_at) return 'disabled';
  return null;
}

/**
 * FR-005, SDD section 11: sets the password chosen through an emailed link, uses up the user's
 * reset tokens and signs the account out everywhere, in one transaction. The link is checked and
 * the password hashed first, without locks; the transaction then locks the user's row and the
 * token's row, in that order (the order changePassword and setTemporaryPassword take them, so
 * none of them deadlock), and checks the link again, so the same link cannot be used twice
 * concurrently. The user then signs in.
 */
export async function confirmPasswordReset(
  pool: Pool,
  limiter: AttemptLimiter,
  ip: string,
  body: PasswordResetConfirm,
): Promise<void> {
  limit(limiter, [`reset:ip:${ipKey(ip)}`]);
  const tokenHash = hashToken(body.token);
  const found = await q.findPasswordReset(pool, tokenHash);
  const owner = found && (await q.findUserById(pool, found.user_id));
  const problem = resetProblem(found, owner);
  if (problem || !found || !owner) {
    throw new AppError('not_found', 'This reset link is not valid', { reason: problem });
  }
  checkNewPassword(body.newPassword, owner.username, 'newPassword');
  const passwordHash = await hashPassword(body.newPassword);
  await withTransaction(pool, async (client) => {
    const user = await q.lockUserById(client, found.user_id);
    const reset = await q.findPasswordResetForUpdate(client, tokenHash);
    const now = resetProblem(reset, user);
    if (now || !user) {
      throw new AppError('not_found', 'This reset link is not valid', { reason: now });
    }
    await q.setChosenPassword(client, user.id, passwordHash);
    await q.markPasswordResetsUsed(client, user.id);
    await q.deleteSessionsOfUser(client, user.id);
  });
}
