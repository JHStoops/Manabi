import { createContext, useContext, useEffect, useReducer } from 'react';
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

export function sessionReducer(_state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case 'signedIn':
      return { status: 'signedIn', user: action.user };
    case 'unreachable':
      return { status: 'unreachable', user: null };
    case 'retry':
      return { status: 'loading', user: null };
    default:
      return { status: 'signedOut', user: null };
  }
}

const SessionContext = createContext<SessionState | null>(null);
const SessionDispatchContext = createContext<Dispatch<SessionAction> | null>(null);

/** Loads the signed-in user from GET /api/v1/me; sign-in and sign-out screens dispatch changes. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const [state, dispatch] = useReducer(sessionReducer, { status: 'loading', user: null });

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
    <SessionContext.Provider value={state}>
      <SessionDispatchContext.Provider value={dispatch}>{children}</SessionDispatchContext.Provider>
    </SessionContext.Provider>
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
