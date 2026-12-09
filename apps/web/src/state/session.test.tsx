import { act, cleanup, render, screen } from '@testing-library/react';
import { ApiRequestError } from '@manabi/api-client';
import type { ApiClient } from '@manabi/api-client';
import type { User } from '@manabi/core';
import {
  ApiContext,
  SessionProvider,
  signOutOn401,
  useApi,
  useSession,
  useSessionDispatch,
} from './session';

afterEach(cleanup);

const learner = { id: 1, role: 'learner' } as User;
const unauthenticated = () => new ApiRequestError(401, 'unauthenticated', 'Sign in to continue');

/** Pending answers, resolved or rejected by the test in any order. */
function deferred() {
  let reject!: (err: unknown) => void;
  const promise = new Promise((_resolve, rej) => {
    reject = rej;
  });
  return { promise, reject };
}

let api: ApiClient;
let dispatch: ReturnType<typeof useSessionDispatch>;
function Probe() {
  api = useApi();
  dispatch = useSessionDispatch();
  return <p>{useSession().status}</p>;
}

function renderWith(inner: Partial<Record<keyof ApiClient, jest.Mock>>) {
  render(
    <ApiContext.Provider value={inner as unknown as ApiClient}>
      <SessionProvider>
        <Probe />
      </SessionProvider>
    </ApiContext.Provider>,
  );
}

// #363 (FR-004): an expired session is noticed on any request, not only GET /me on load.
describe('SessionProvider 401 handling', () => {
  it('signs out when any request answers 401 and passes the error on', async () => {
    const GET = jest.fn((url: string) =>
      url === '/api/v1/me' ? Promise.resolve(learner) : Promise.reject(unauthenticated()),
    );
    renderWith({ GET });
    expect(await screen.findByText('signedIn')).toBeTruthy();
    await act(() => expect(api.GET('/api/v1/courses')).rejects.toBeInstanceOf(ApiRequestError));
    expect(screen.getByText('signedOut')).toBeTruthy();
    expect(GET).toHaveBeenLastCalledWith('/api/v1/courses');
  });

  it('keeps the session for other errors', async () => {
    const POST = jest.fn(() => Promise.reject(new ApiRequestError(403, 'forbidden', 'No')));
    renderWith({ GET: jest.fn(() => Promise.resolve(learner)), POST });
    expect(await screen.findByText('signedIn')).toBeTruthy();
    await act(() => expect(api.POST('/api/v1/auth/logout' as never)).rejects.toThrow('No'));
    expect(screen.getByText('signedIn')).toBeTruthy();
  });

  it('does not treat wrong sign-in credentials as an expired session', async () => {
    const POST = jest.fn(() => Promise.reject(unauthenticated()));
    renderWith({ GET: jest.fn(() => Promise.resolve(learner)), POST });
    expect(await screen.findByText('signedIn')).toBeTruthy();
    await act(() => expect(api.POST('/api/v1/auth/login' as never)).rejects.toThrow());
    expect(screen.getByText('signedIn')).toBeTruthy();
  });

  it('ignores a 401 from a request sent before the current sign-in', async () => {
    const stale = deferred();
    const GET = jest.fn((url: string) =>
      url === '/api/v1/me' ? Promise.reject(unauthenticated()) : stale.promise,
    );
    renderWith({ GET });
    expect(await screen.findByText('signedOut')).toBeTruthy();
    // Sent while signed out; the user signs in before it answers.
    const pending = api.GET('/api/v1/courses').catch(() => undefined);
    act(() => dispatch({ type: 'signedIn', user: learner }));
    await act(async () => {
      stale.reject(unauthenticated());
      await pending;
    });
    expect(screen.getByText('signedIn')).toBeTruthy();
  });

  it('keeps client members other than the verbs', () => {
    const extra = { GET: jest.fn(), baseUrl: '/x', ping: () => 'pong' };
    const wrapped = signOutOn401(
      extra as unknown as ApiClient,
      () => 0,
      jest.fn(),
    ) as unknown as typeof extra;
    expect(wrapped.baseUrl).toBe('/x');
    expect(wrapped.ping()).toBe('pong');
    expect(wrapped.GET).not.toBe(extra.GET);
  });
});
