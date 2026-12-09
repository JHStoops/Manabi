import { createContext, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import type { Dispatch, ReactNode } from 'react';
import { createApiClient } from '@manabi/api-client';
import { ApiRequestError } from '@manabi/api-client';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { LearnerSettings, User } from '@manabi/core';

/** The generated API client (IF-05); same origin, session cookie. Tests provide a fake. */
export const ApiContext = createContext<ApiClient>(createApiClient());
export const useApi = () => useContext(ApiContext);

export type SessionState =
  | { status: 'loading'; user: null }
  | { status: 'signedOut'; user: null }
  | { status: 'unreachable'; user: null }
  | { status: 'signedIn'; user: User };

export type SessionAction =
  | { type: 'signedIn'; user: User }
  | { type: 'signedOut' }
  | { type: 'unreachable' }
  | { type: 'retry' };

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case 'signedIn':
      return { status: 'signedIn', user: action.user };
    case 'unreachable':
      return { status: 'unreachable', user: null };
    case 'retry':
      return { status: 'loading', user: null };
    default:
      // Same object when already signed out, so a repeated 401 does not re-render the tree.
      return state.status === 'signedOut' ? state : { status: 'signedOut', user: null };
  }
}

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

/** Wrong credentials answer 401 here; that is a failed sign-in, not an expired session. */
const SIGN_IN_PATHS: readonly string[] = ['/api/v1/auth/login', '/api/v1/auth/accept-invite'];

/**
 * #363: wraps the API client so a 401 from any request signs the app out (FR-004: a session
 * expired or revoked elsewhere), not only GET /me on first load. `onUnauthenticated` gets a
 * token taken when the request started, so a 401 from a request sent under an earlier session
 * is ignored. Members other than the verbs are passed through unchanged.
 */
export function signOutOn401(
  api: ApiClient,
  begin: () => number,
  onUnauthenticated: (startedIn: number) => void,
): ApiClient {
  // Anything a client gains besides the verbs is kept as it is.
  const wrapped: Record<string, unknown> = { ...(api as unknown as Record<string, unknown>) };
  for (const name of METHODS satisfies readonly (keyof ApiClient)[]) {
    const call = (api as unknown as Record<string, unknown>)[name];
    if (typeof call !== 'function') continue;
    wrapped[name] = (path: string, ...rest: unknown[]) => {
      const startedIn = begin();
      const result = (call as (...a: unknown[]) => Promise<unknown>).call(api, path, ...rest);
      // Watches the call's own promise and hands back that same promise, so callers see it
      // settle exactly as before and still handle (or not) its rejection themselves.
      Promise.resolve(result).catch((err: unknown) => {
        if (err instanceof ApiRequestError && err.status === 401 && !SIGN_IN_PATHS.includes(path))
          onUnauthenticated(startedIn);
      });
      return result;
    };
  }
  return wrapped as unknown as ApiClient;
}

const SessionContext = createContext<SessionState | null>(null);
const SessionDispatchContext = createContext<Dispatch<SessionAction> | null>(null);

/** Loads the signed-in user from GET /api/v1/me; sign-in and sign-out screens dispatch changes. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const outer = useApi();
  const [state, dispatch] = useReducer(sessionReducer, { status: 'loading', user: null });

  // Counts sign-ins, so a 401 is acted on only while the session it was sent under is current.
  const session = useRef({ signedIn: false, epoch: 0 });
  if (state.status === 'signedIn' && !session.current.signedIn) {
    session.current = { signedIn: true, epoch: session.current.epoch + 1 };
  } else if (state.status !== 'signedIn' && session.current.signedIn) {
    session.current = { signedIn: false, epoch: session.current.epoch };
  }
  const api = useMemo(
    () =>
      signOutOn401(
        outer,
        () => session.current.epoch,
        (startedIn) => {
          const now = session.current;
          if (now.signedIn && now.epoch === startedIn) dispatch({ type: 'signedOut' });
        },
      ),
    [outer],
  );

  useEffect(() => {
    if (state.status !== 'loading') return;
    let current = true;
    api.GET('/api/v1/me').then(
      (user) => current && dispatch({ type: 'signedIn', user }),
      // Only a 401 means signed out; a network failure or 5xx is "cannot reach the server".
      (err) =>
        current &&
        dispatch({
          type: err instanceof ApiRequestError && err.status === 401 ? 'signedOut' : 'unreachable',
        }),
    );
    return () => {
      current = false;
    };
  }, [api, state.status === 'loading']);

  return (
    <ApiContext.Provider value={api}>
      <SessionContext.Provider value={state}>
        <SessionDispatchContext.Provider value={dispatch}>
          {children}
        </SessionDispatchContext.Provider>
      </SessionContext.Provider>
    </ApiContext.Provider>
  );
}

export function useSession(): SessionState {
  const state = useContext(SessionContext);
  if (!state) throw new Error('useSession must be used inside SessionProvider');
  return state;
}

export function useSessionDispatch(): Dispatch<SessionAction> {
  const dispatch = useContext(SessionDispatchContext);
  if (!dispatch) throw new Error('useSessionDispatch must be used inside SessionProvider');
  return dispatch;
}

const defaultSettings = learnerSettingsSchema.parse({});

/** The signed-in learner's settings, or the defaults when signed out or outside a provider. */
/** The signed-in user's id, or undefined (also outside a SessionProvider). */
export function useUserId(): number | undefined {
  return useContext(SessionContext)?.user?.id;
}

export function useSettings(): LearnerSettings {
  return useContext(SessionContext)?.user?.settings ?? defaultSettings;
}
