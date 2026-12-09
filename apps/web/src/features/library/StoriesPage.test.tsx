import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { StorySummary, User } from '@manabi/core';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ApiContext, SessionProvider } from '../../state/session';
import StoriesPage from './StoriesPage';

// FR-253: the active course's stories by level, with progress and the beyond mark. Layout widths
// are CSS that jsdom does not lay out.

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const story = (key: string, levelCode: string, extra: Partial<StorySummary> = {}) =>
  ({
    key: `ja-en:story:${key}`,
    courseId: 3,
    title: key[0]!.toUpperCase() + key.slice(1),
    icon: null,
    levelCode,
    beyond: null,
    sentenceCount: 4,
    position: 0,
    questionCount: 2,
    credit: { source: 'Manabi', licence: 'CC0' },
    ...extra,
  }) satisfies StorySummary;

function mount(
  activeCourseId: number | null,
  stories: StorySummary[] | Promise<never>,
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
        : Array.isArray(stories)
          ? Promise.resolve({ stories })
          : stories,
    ),
  };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <SessionProvider>
        <AppThemeProvider>
          <MemoryRouter initialEntries={['/library/stories']}>
            <Routes>
              <Route path="/library/stories" element={<StoriesPage />} />
            </Routes>
          </MemoryRouter>
        </AppThemeProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return api;
}

describe('StoriesPage', () => {
  it.each(['light', 'dark'] as const)(
    "groups the active course's stories by level with their progress, under the %s theme",
    async (mode) => {
      mount(
        3,
        [
          story('water', 'N5', { icon: '💧', position: 0 }),
          story('school', 'N5', { position: 2 }),
          story('lunch', 'N4', {
            position: 4,
            beyond: { levelCode: 'N4', unitTitle: 'Travel' },
          }),
          story('other', 'N5', { courseId: 9 }),
        ],
        mode,
      );
      await screen.findByRole('heading', { name: 'Stories' });
      const headings = await screen.findAllByRole('heading', { level: 2 });
      expect(headings.map((h) => h.textContent)).toEqual(['N5', 'N4']);
      const n5 = within(headings[0]!.closest('section')!);
      expect(n5.getAllByRole('link')).toHaveLength(2);
      const water = n5.getByRole('link', { name: /Water/ });
      expect(water.getAttribute('href')).toBe(
        `/library/stories/${encodeURIComponent('ja-en:story:water')}`,
      );
      expect(water.textContent).toContain('Not read yet');
      expect(water.textContent).not.toContain('beyond your path');
      expect(n5.getByRole('link', { name: /School/ }).textContent).toContain(
        '2 of 4 sentences read',
      );
      const lunch = within(headings[1]!.closest('section')!).getByRole('link', { name: /Lunch/ });
      expect(lunch.textContent).toContain('Read');
      expect(lunch.textContent).toContain('(beyond your path)');
      expect(screen.queryByRole('link', { name: /Other/ })).toBeNull();
      expect(screen.getByRole('link', { name: 'Library' }).getAttribute('href')).toBe('/library');
    },
  );

  it('says when the course has no stories', async () => {
    mount(3, [story('other', 'N5', { courseId: 9 })]);
    await screen.findByText('This course has no stories yet.');
  });

  it('asks for a course when none is chosen', async () => {
    mount(null, []);
    await screen.findByText('Choose a course on the Learn tab to see its stories.');
  });

  it('shows the API problem', async () => {
    mount(3, Promise.reject({ error: { code: 'internal', message: 'Down', details: null } }));
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
  });
});
