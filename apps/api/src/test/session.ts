import type { FastifyInstance } from 'fastify';
import type { CoursePath } from '@manabi/core';
import { SESSION_COOKIE } from '../modules/auth/guard';

/** The options that make `app.inject` a request of this user: the cookie and the origin header. */
export interface TestSession {
  cookies: Record<string, string>;
  headers: { origin: string };
}

/**
 * Signs a seeded user in, for a test that only needs someone signed in. Tests about signing in
 * itself do it by hand.
 */
export async function sessionOf(
  app: FastifyInstance,
  identifier: string,
  password: string,
): Promise<TestSession> {
  const login = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    payload: { identifier, password },
  });
  const cookie = login.cookies.find((c) => c.name === SESSION_COOKIE);
  if (!cookie)
    throw new Error(`${identifier} could not sign in: ${login.statusCode} ${login.body}`);
  return {
    cookies: { [SESSION_COOKIE]: cookie.value },
    headers: { origin: 'http://localhost:3000' },
  };
}

/** FR-020: the sections of the learner's path, as `GET /courses/:id/path` gives them. */
export async function pathSections(app: FastifyInstance, courseId: number, session: object) {
  const response = await app.inject({ url: `/api/v1/courses/${courseId}/path`, ...session });
  return response.json<CoursePath>().sections;
}
