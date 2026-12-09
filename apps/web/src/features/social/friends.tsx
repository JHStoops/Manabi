import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { PublicProfile } from '@manabi/core';
import { useApi } from '../../state/session';
import { apiErrorMessage } from '../auth/ui';

// FR-182: the learners the caller follows, shared by the Social tab's leaderboard (Follow) and
// friends list (Unfollow), so following someone on the board lists them as a friend (#367).

export interface FriendsState {
  /** The friends with their stats; null until the first load succeeds. */
  friends: PublicProfile[] | null;
  /**
   * Who the caller follows. Usually the friends' ids, but a follow whose list reload failed is
   * here before it is in `friends`. Null until the first load succeeds.
   */
  following: number[] | null;
  /** Why the list could not be loaded or refreshed; empty when it is current. */
  problem: string;
  /** A follow or unfollow is in flight; every follow and unfollow button waits for it. */
  busy: boolean;
  /** What the last follow or unfollow did, for a polite live region. */
  status: string;
}

export type FriendsAction =
  | { type: 'loaded'; friends: PublicProfile[] }
  | { type: 'failed'; problem: string }
  | { type: 'started' }
  | { type: 'settled' }
  | { type: 'followed'; userId: number; status: string }
  | { type: 'unfollowed'; userId: number; status: string };

export const initialFriendsState: FriendsState = {
  friends: null,
  following: null,
  problem: '',
  busy: false,
  status: '',
};

export function friendsReducer(state: FriendsState, action: FriendsAction): FriendsState {
  switch (action.type) {
    case 'loaded':
      return {
        ...state,
        friends: action.friends,
        following: action.friends.map((f) => f.id),
        problem: '',
      };
    case 'failed':
      return { ...state, problem: action.problem };
    case 'started':
      return { ...state, busy: true, status: '' };
    case 'settled':
      return { ...state, busy: false };
    case 'followed':
      return {
        ...state,
        busy: false,
        status: action.status,
        following: [...(state.following ?? []).filter((id) => id !== action.userId), action.userId],
      };
    case 'unfollowed':
      return {
        ...state,
        busy: false,
        status: action.status,
        friends: state.friends && state.friends.filter((f) => f.id !== action.userId),
        following: state.following && state.following.filter((id) => id !== action.userId),
      };
  }
}

/** The learner a follow or unfollow is for. */
export interface FriendTarget {
  id: number;
  displayName: string;
}

export interface Friends extends FriendsState {
  /** Follows a learner, then refreshes the list. Rejects only if the follow itself failed. */
  follow(target: FriendTarget): Promise<void>;
  /** Unfollows a learner. Rejects if the unfollow failed. */
  unfollow(target: FriendTarget): Promise<void>;
  /** Loads the list again after `problem`. */
  retry(): void;
}

const FriendsContext = createContext<Friends | null>(null);

/** Loads the caller's friends once for the components inside it (`useFriends`). */
export function FriendsProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const api = useApi();
  const [state, dispatch] = useReducer(friendsReducer, initialFriendsState);
  // Each load's number: only the latest one's result is used. An unfollow while a load is in
  // flight starts a new one, so a stale list never brings the unfollowed learner back (#367).
  const loads = useRef(0);
  const loading = useRef(false);
  // Read synchronously, so a second click before the re-render is not sent too.
  const busy = useRef(false);

  const load = useCallback(() => {
    const seq = ++loads.current;
    loading.current = true;
    const settle = (action: FriendsAction) => {
      if (seq !== loads.current) return;
      loading.current = false;
      dispatch(action);
    };
    api.GET('/api/v1/friends').then(
      (body) => settle({ type: 'loaded', friends: body.friends }),
      (err: unknown) => settle({ type: 'failed', problem: apiErrorMessage(t, err) }),
    );
  }, [api, t]);
  useEffect(load, [load]);

  const value = useMemo<Friends>(() => {
    /** Runs one follow or unfollow at a time; a call while one is in flight does nothing. */
    async function mutate(send: () => Promise<unknown>, done: () => void) {
      if (busy.current) return;
      busy.current = true;
      dispatch({ type: 'started' });
      try {
        await send();
      } catch (err) {
        dispatch({ type: 'settled' });
        throw err;
      } finally {
        busy.current = false;
      }
      done();
    }
    const path = (target: FriendTarget) => ({ params: { path: { userId: String(target.id) } } });
    return {
      ...state,
      follow: (target) =>
        mutate(
          () => api.PUT('/api/v1/follows/{userId}', { ...path(target), body: {} }),
          () => {
            const status = t('leaderboard.followed', { name: target.displayName });
            dispatch({ type: 'followed', userId: target.id, status });
            // For their stats in the friends list; a failure shows as `problem`, with a retry.
            load();
          },
        ),
      unfollow: (target) =>
        mutate(
          () => api.DELETE('/api/v1/follows/{userId}', path(target)),
          () => {
            const status = t('leaderboard.unfollowed', { name: target.displayName });
            dispatch({ type: 'unfollowed', userId: target.id, status });
            if (loading.current) load();
          },
        ),
      retry: load,
    };
  }, [state, api, t, load]);
  return <FriendsContext.Provider value={value}>{children}</FriendsContext.Provider>;
}

/**
 * The caller's friends. Throws outside a FriendsProvider: the leaderboard and friends list are
 * only rendered inside one (SocialPage), and a silent fallback would hide a missing provider.
 */
export function useFriends(): Friends {
  const friends = useContext(FriendsContext);
  if (!friends) throw new Error('useFriends needs a FriendsProvider');
  return friends;
}
