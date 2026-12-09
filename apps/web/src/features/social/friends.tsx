import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { PublicProfile } from '@manabi/core';
import { useApi } from '../../state/session';
import { apiErrorMessage } from '../auth/ui';

// FR-182: the learners the caller follows, shared by the Social tab's leaderboard (Follow) and
// friends list (Unfollow), so following someone on the board lists them as a friend (#367).

interface FriendsState {
  /** null until the first load succeeds. */
  friends: PublicProfile[] | null;
  /** The load's error message; empty when none. */
  problem: string;
}

type FriendsAction =
  | { type: 'loaded'; friends: PublicProfile[] }
  | { type: 'failed'; problem: string }
  | { type: 'unfollowed'; userId: number };

export function friendsReducer(state: FriendsState, action: FriendsAction): FriendsState {
  switch (action.type) {
    case 'loaded':
      return { friends: action.friends, problem: '' };
    case 'failed':
      return { ...state, problem: action.problem };
    case 'unfollowed':
      return {
        ...state,
        friends: state.friends && state.friends.filter((f) => f.id !== action.userId),
      };
  }
}

interface Friends extends FriendsState {
  /** Follows a learner, then reloads the list (for their stats). Rejects if either fails. */
  follow(userId: number): Promise<void>;
  /** Unfollows a learner. Rejects with the API error. */
  unfollow(userId: number): Promise<void>;
}

const FriendsContext = createContext<Friends | null>(null);

export function FriendsProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const api = useApi();
  const [state, dispatch] = useReducer(friendsReducer, { friends: null, problem: '' });

  const load = useCallback(
    () =>
      api.GET('/api/v1/friends').then(
        (body) => dispatch({ type: 'loaded', friends: body.friends }),
        (err: unknown) => dispatch({ type: 'failed', problem: apiErrorMessage(t, err) }),
      ),
    [api, t],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const value = useMemo<Friends>(
    () => ({
      ...state,
      async follow(userId) {
        await api.PUT('/api/v1/follows/{userId}', {
          params: { path: { userId: String(userId) } },
          body: {},
        });
        // A failed reload rejects too, so the caller says so rather than showing Follow again.
        const body = await api.GET('/api/v1/friends');
        dispatch({ type: 'loaded', friends: body.friends });
      },
      async unfollow(userId) {
        await api.DELETE('/api/v1/follows/{userId}', {
          params: { path: { userId: String(userId) } },
        });
        dispatch({ type: 'unfollowed', userId });
      },
    }),
    [state, api],
  );
  return <FriendsContext.Provider value={value}>{children}</FriendsContext.Provider>;
}

/** The caller's friends; must be used inside a FriendsProvider. */
export function useFriends(): Friends {
  const friends = useContext(FriendsContext);
  if (!friends) throw new Error('useFriends needs a FriendsProvider');
  return friends;
}
