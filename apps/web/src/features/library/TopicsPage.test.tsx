import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { Topic, User } from '@manabi/core';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ApiContext, SessionProvider } from '../../state/session';
import TopicsPage from './TopicsPage';

// FR-245: the topic grid of the active course. The grid's 360 px / desktop columns come from CSS
// (auto-fill, minmax) that jsdom does not lay out; here it renders under the light and dark
// themes, which is what the shared theme tokens affect.

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const topic = (key: string, courseId: number, learned: number, total: number): Topic => ({
  key,
  courseId,
  title: key[0]!.toUpperCase() + key.slice(1),
  icon: '🍜',
  learned,
  total,
});

function mount(
  activeCourseId: number | null,
  topics: Topic[] | Promise<never>,
  colorMode: 'light' | 'dark' = 'light',
) {
  const me = {
    id: 1,
    role: 'learner',
    settings: learnerSettingsSchema.parse({ activeCourseId, colorMode }),
  } as User;
  const api = {
    GET: jest.fn((url: string) =>
      url === '/api/v1/me'
        ? Promise.resolve(me)
        : Array.isArray(topics)
          ? Promise.resolve({ topics })
          : topics,
    ),
  };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <SessionProvider>
        <AppThemeProvider>
          <MemoryRouter initialEntries={['/library/topics']}>
            <Routes>
              <Route path="/library/topics" element={<TopicsPage />} />
            </Routes>
          </MemoryRouter>
        </AppThemeProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return api;
}

describe('TopicsPage', () => {
  it.each(['light', 'dark'] as const)(
    "shows the active course's topics with icon, title and learned counts, under the %s theme",
    async (mode) => {
      const api = mount(
        3,
        [topic('food', 3, 2, 10), topic('travel', 3, 0, 4), topic('other', 9, 1, 1)],
        mode,
      );
      await screen.findByRole('heading', { name: 'Study by topic' });
      await screen.findByRole('link', { name: /Food/ });
      expect(api.GET).toHaveBeenCalledWith('/api/v1/topics');

      const links = screen
        .getAllByRole('link')
        .filter((a) => a.getAttribute('href')?.includes('topics/'));
      expect(links.map((a) => a.getAttribute('href'))).toEqual([
        '/library/topics/food',
        '/library/topics/travel',
      ]);
      const food = screen.getByRole('link', { name: /Food/ });
      within(food).getByText('2 of 10 words learned');
      expect(within(food).getByText('🍜').getAttribute('aria-hidden')).toBe('true');
      within(screen.getByRole('link', { name: /Travel/ })).getByText('0 of 4 words learned');
      // Another course's topic is not in this grid.
      expect(screen.queryByText('Other')).toBeNull();
      expect(screen.getByRole('link', { name: 'Library' }).getAttribute('href')).toBe('/library');
    },
  );

  it('says so when the course has no topics', async () => {
    mount(3, [topic('other', 9, 0, 1)]);
    expect(await screen.findByText('This course has no topics yet.')).toBeTruthy();
  });

  it('asks the learner to choose a course when none is active', async () => {
    mount(null, []);
    expect(
      await screen.findByText('Choose a course on the Learn tab to see its topics.'),
    ).toBeTruthy();
  });

  it('shows the API problem', async () => {
    mount(3, Promise.reject({ error: { code: 'internal', message: 'boom', details: null } }));
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
  });
});
