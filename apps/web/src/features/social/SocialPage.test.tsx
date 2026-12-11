import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ApiRequestError } from '@manabi/api-client';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { FriendList, NudgeList, User } from '@manabi/core';
import '../../i18n';
import { ApiContext, SessionProvider } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import SocialPage from './SocialPage';

// FR-182, FR-183: the friends list and the nudge notification list.

beforeEach(() => {
  window.confirm = jest.fn(() => true);
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const friends: FriendList = {
  friends: [
    {
      id: 2,
      displayName: 'Ken',
      currentStreak: 12,
      level: 4,
      weeklyXp: 250,
      section: 'Greetings',
      following: true,
    },
  ],
};
const nudges: NudgeList = {
  nudges: [
    {
      id: 1,
      fromUserId: 2,
      fromDisplayName: 'Ken',
      kind: 'keep_going',
      sentAt: '2026-11-25T01:00:00.000Z',
      seen: false,
    },
    {
      id: 2,
      fromUserId: 3,
      fromDisplayName: 'Mei',
      kind: 'nice_work',
      sentAt: '2026-11-24T01:00:00.000Z',
      seen: true,
    },
  ],
};

const me: User = {
  id: 1,
  username: 'hana',
  email: null,
  displayName: 'Hana',
  role: 'learner',
  mustChangePassword: false,
  timeZone: 'Asia/Tokyo',
  settings: learnerSettingsSchema.parse({}),
  disabledAt: null,
};

function mount(
  post = jest.fn().mockResolvedValue(null),
  del = jest.fn().mockResolvedValue(null),
  {
    friendList = (): unknown => friends,
    board = { weekStart: '2026-11-23', entries: [] as unknown[] },
  } = {},
) {
  const put = jest.fn().mockResolvedValue(null);
  const api = {
    GET: (url: string) =>
      Promise.resolve(
        url === '/api/v1/friends'
          ? friendList()
          : ({ '/api/v1/me': me, '/api/v1/leaderboard': board }[url] ?? nudges),
      ),
    POST: post,
    PUT: put,
    DELETE: del,
  } as unknown as ApiClient;
  render(
    <ApiContext.Provider value={api}>
      <AppThemeProvider>
        <SessionProvider>
          <SocialPage />
        </SessionProvider>
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
  return { post, put, del };
}

describe('SocialPage', () => {
  it('lists friends with streak, level, weekly XP and section', async () => {
    mount();
    const row = (await screen.findByText('Ken', { selector: 'td' })).closest('tr')!;
    expect(row.textContent).toContain('12');
    expect(row.textContent).toContain('4');
    expect(row.textContent).toContain('250');
    expect(row.textContent).toContain('Greetings');
  });

  it('sends a nudge and then shows it as sent', async () => {
    const { post } = mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Nice work: Ken' }));
    await screen.findByText('Nudge sent');
    expect(post).toHaveBeenCalledWith('/api/v1/nudges', {
      body: { toUserId: 2, kind: 'nice_work' },
    });
  });

  // #391: a double tap must send one nudge, not a second that the server refuses.
  it('sends a nudge once on a double tap', async () => {
    const { post } = mount();
    const nudge = await screen.findByRole('button', { name: 'Nice work: Ken' });
    fireEvent.click(nudge);
    fireEvent.click(nudge);
    await screen.findByText('Nudge sent');
    expect(post.mock.calls.filter(([url]) => url === '/api/v1/nudges')).toHaveLength(1);
  });

  it('shows why a nudge was refused', async () => {
    const post = jest
      .fn()
      .mockRejectedValue(
        new ApiRequestError(409, 'conflict', 'You already nudged this friend today'),
      );
    mount(post);
    fireEvent.click(await screen.findByRole('button', { name: 'Keep going: Ken' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'You already nudged this friend today',
    );
  });

  it('unfollows a friend', async () => {
    const { del } = mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Unfollow: Ken' }));
    await waitFor(() => expect(screen.queryByText('Ken', { selector: 'td' })).toBeNull());
    expect(del).toHaveBeenCalledWith('/api/v1/follows/{userId}', {
      params: { path: { userId: '2' } },
    });
  });

  it('does nothing when Unfollow is cancelled (#379)', async () => {
    window.confirm = jest.fn(() => false);
    const { del } = mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Unfollow: Ken' }));
    expect(window.confirm).toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  // FR-182 (#367): a learner follows someone from the board, and they join the friends list.
  it('follows a learner from the leaderboard, who then appears in the friends list', async () => {
    let followed = false;
    const mei = { ...friends.friends[0]!, id: 3, displayName: 'Mei', weeklyXp: 90 };
    const { put } = mount(undefined, undefined, {
      friendList: () => (followed ? { friends: [mei] } : { friends: [] }),
      board: {
        weekStart: '2026-11-23',
        entries: [
          { rank: 1, userId: 3, displayName: 'Mei', xp: 90 },
          { rank: 2, userId: 1, displayName: 'Hana', xp: 40 },
        ],
      },
    });
    await screen.findByText(/You are not following anyone yet/);
    put.mockImplementation(() => {
      followed = true;
      return Promise.resolve(null);
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Follow: Mei' }));
    const row = (await screen.findByText('Mei', { selector: 'td' })).closest('tr')!;
    expect(row.textContent).toContain('90');
    expect(put).toHaveBeenCalledWith('/api/v1/follows/{userId}', {
      params: { path: { userId: '3' } },
      body: {},
    });
    // The caller's own row has no Follow button.
    expect(screen.queryByRole('button', { name: 'Follow: Hana' })).toBeNull();
    // Unfollowing from the friends list updates the board's row too.
    const unfollows = screen.getAllByRole('button', { name: 'Unfollow: Mei' });
    expect(unfollows).toHaveLength(2);
    fireEvent.click(unfollows[1]!);
    await screen.findByRole('button', { name: 'Follow: Mei' });
    expect(screen.queryByText('Mei', { selector: 'td' })).toBeNull();
  });

  // #367 review: an unfollow while a follow's list reload is in flight must stick.
  it('does not bring back a friend unfollowed while the list was reloading', async () => {
    const ken = friends.friends[0]!;
    const mei = { ...ken, id: 3, displayName: 'Mei', weeklyXp: 90 };
    let resolveStale: (list: FriendList) => void = () => {};
    let lists: (() => unknown)[] = [() => friends];
    const { del } = mount(undefined, undefined, {
      friendList: () => (lists.shift() ?? (() => ({ friends: [mei] })))(),
      board: {
        weekStart: '2026-11-23',
        entries: [{ rank: 1, userId: 3, displayName: 'Mei', xp: 90 }],
      },
    });
    await screen.findByText('Ken', { selector: 'td' });
    // The reload after following Mei hangs, and answers late with the list from before.
    lists = [() => new Promise<FriendList>((resolve) => (resolveStale = resolve))];
    fireEvent.click(await screen.findByRole('button', { name: 'Follow: Mei' }));
    await screen.findByText('Following Mei');
    fireEvent.click(screen.getByRole('button', { name: 'Unfollow: Ken' }));
    await screen.findByText('Unfollowed Ken');
    expect(del).toHaveBeenCalledTimes(1);
    await screen.findByText('Mei', { selector: 'td' });
    await act(async () => resolveStale({ friends: [ken, mei] }));
    expect(screen.queryByText('Ken', { selector: 'td' })).toBeNull();
    screen.getByText('Mei', { selector: 'td' });
  });

  it('lists nudges, marks the unseen ones new and marks them seen', async () => {
    const { post } = mount();
    expect(await screen.findByText(/Ken says keep going!/)).toHaveProperty(
      'textContent',
      'Ken says keep going! (new)',
    );
    expect(screen.getByText('Mei says nice work!').textContent).not.toContain('(new)');
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/nudges/seen', { body: {} }));
  });
});
