import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiRequestError } from '@manabi/api-client';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { User } from '@manabi/core';
import '../../i18n';
import { ApiContext, SessionProvider } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import Badges from './Badges';
import { FriendsProvider } from './friends';
import Leaderboard from './Leaderboard';

// FR-180, FR-181, FR-184: the weekly board and the top-three badges.

beforeEach(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const me = (settings: object): User => ({
  id: 2,
  username: 'ken',
  email: null,
  displayName: 'Ken',
  role: 'learner',
  mustChangePassword: false,
  timeZone: 'Asia/Tokyo',
  settings: learnerSettingsSchema.parse(settings),
  disabledAt: null,
});

function mount(
  user: User,
  responses: Record<string, unknown>,
  ui: JSX.Element,
  { PUT = jest.fn().mockResolvedValue(null), DELETE = jest.fn().mockResolvedValue(null) } = {},
) {
  const GET = jest.fn((url: string) =>
    Promise.resolve(
      url === '/api/v1/me' ? user : (responses[url] ?? (url === '/api/v1/friends' && noFriends)),
    ),
  );
  const api = { GET, PUT, DELETE } as unknown as ApiClient;
  render(
    <ApiContext.Provider value={api}>
      <AppThemeProvider>
        <SessionProvider>
          <FriendsProvider>{ui}</FriendsProvider>
        </SessionProvider>
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
  return { GET, PUT, DELETE };
}

const noFriends = { friends: [] };
const profile = (id: number, displayName: string) => ({
  id,
  displayName,
  currentStreak: 0,
  level: null,
  weeklyXp: 80,
  section: null,
  following: true,
});

describe('Leaderboard', () => {
  const board = {
    weekStart: '2026-11-23',
    entries: [
      { rank: 1, userId: 1, displayName: 'Hana', xp: 120 },
      { rank: 2, userId: 2, displayName: 'Ken', xp: 80 },
      { rank: 2, userId: 3, displayName: 'Rei', xp: 80 },
    ],
  };

  it('lists learners by rank, marking the caller and who they follow', async () => {
    mount(
      me({}),
      { '/api/v1/leaderboard': board, '/api/v1/friends': { friends: [profile(3, 'Rei')] } },
      <Leaderboard />,
    );
    await screen.findByRole('button', { name: 'Follow: Hana' });
    expect(screen.getAllByRole('listitem').map((i) => i.textContent)).toEqual([
      '1. Hana: 120 XP Follow',
      '2. Ken: 80 XP (you)',
      '2. Rei: 80 XP (following) Unfollow',
    ]);
    screen.getByRole('button', { name: 'Unfollow: Rei' });
    expect(screen.queryByText(/not on the board/)).toBeNull();
  });

  // FR-182 (#367): following from the board, then unfollowing.
  it('follows and unfollows a learner from their row', async () => {
    const { GET, PUT, DELETE } = mount(me({}), { '/api/v1/leaderboard': board }, <Leaderboard />);
    // The reload after following lists Hana as a friend.
    GET.mockImplementation((url: string) =>
      Promise.resolve(
        url === '/api/v1/friends'
          ? { friends: [profile(1, 'Hana')] }
          : url === '/api/v1/me'
            ? me({})
            : board,
      ),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Follow: Hana' }));
    const unfollow = await screen.findByRole('button', { name: 'Unfollow: Hana' });
    expect(PUT).toHaveBeenCalledWith('/api/v1/follows/{userId}', {
      params: { path: { userId: '1' } },
      body: {},
    });
    expect(within(unfollow.closest('li')!).getByText(/\(following\)/)).toBeTruthy();
    fireEvent.click(unfollow);
    await screen.findByRole('button', { name: 'Follow: Hana' });
    expect(DELETE).toHaveBeenCalledWith('/api/v1/follows/{userId}', {
      params: { path: { userId: '1' } },
    });
  });

  it('sends one follow per click while it is in flight, and shows why one failed', async () => {
    let fail: (err: unknown) => void = () => {};
    const PUT = jest.fn(() => new Promise((_, reject) => (fail = reject)));
    mount(me({}), { '/api/v1/leaderboard': board }, <Leaderboard />, { PUT });
    const follow = await screen.findByRole('button', { name: 'Follow: Hana' });
    fireEvent.click(follow);
    expect(follow.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(follow);
    expect(PUT).toHaveBeenCalledTimes(1);
    fail(new ApiRequestError(404, 'not_found', 'Learner not found'));
    expect((await screen.findByRole('alert')).textContent).toBe('That no longer exists.');
    await waitFor(() => expect(follow.getAttribute('aria-disabled')).toBe('false'));
  });

  it('says so when the friends list cannot be reloaded after a follow', async () => {
    const { GET } = mount(me({}), { '/api/v1/leaderboard': board }, <Leaderboard />);
    await screen.findByRole('button', { name: 'Follow: Hana' });
    GET.mockImplementation(() =>
      Promise.reject(new ApiRequestError(503, 'service_unavailable', 'Try again later')),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Follow: Hana' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('shows no follow buttons until the friends list is known', async () => {
    mount(
      me({}),
      { '/api/v1/leaderboard': board, '/api/v1/friends': new Promise(() => {}) },
      <Leaderboard />,
    );
    await screen.findByText('1. Hana: 120 XP');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('tells an opted-out learner they are not listed', async () => {
    mount(
      me({ appearOnLeaderboard: false }),
      { '/api/v1/leaderboard': { ...board, entries: [] } },
      <Leaderboard />,
    );
    await screen.findByText(/not on the board/);
    await screen.findByText('Nobody has earned XP this week yet.');
  });
});

describe('Badges', () => {
  it('shows each top-three finish, or says there are none', async () => {
    mount(
      me({}),
      { '/api/v1/me/badges': { badges: [{ weekStart: '2026-11-16', rank: 1, xp: 300 }] } },
      <Badges />,
    );
    await screen.findByText('Week of 2026-11-16: place 1 (300 XP)');
    cleanup();
    mount(me({}), { '/api/v1/me/badges': { badges: [] } }, <Badges />);
    await screen.findByText(/No badges yet/);
  });
});
