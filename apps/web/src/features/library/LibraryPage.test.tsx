import { MemoryRouter } from 'react-router-dom';
import { act, cleanup, render, screen } from '@testing-library/react';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { CourseListEntry, PracticeModeEntry, User } from '@manabi/core';
import { japanese } from '@manabi/lang-ja';
import '../../i18n';
import { ActivePluginContext, ActivePluginProvider } from '../../state/plugins';
import { ApiContext, SessionProvider } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import LibraryPage from './LibraryPage';

// FR-241: the Kanji area appears only when the active course's plugin has character study.

beforeEach(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const user = {
  id: 1,
  role: 'learner',
  settings: learnerSettingsSchema.parse({ activeCourseId: 3 }),
} as User;

const course = (id: number, plugin: string) =>
  ({ id, plugin, enrolled: true, active: id === 3 }) as CourseListEntry;

function mount(courses: CourseListEntry[], modes: PracticeModeEntry[] = []) {
  const api = {
    GET: jest.fn((url: string) =>
      Promise.resolve(
        url === '/api/v1/me'
          ? user
          : url === '/api/v1/courses/{id}/practice-modes'
            ? { modes }
            : { courses },
      ),
    ),
  } as unknown as ApiClient;
  render(
    <ApiContext.Provider value={api}>
      <SessionProvider>
        <ActivePluginProvider>
          <AppThemeProvider>
            <MemoryRouter>
              <LibraryPage />
            </MemoryRouter>
          </AppThemeProvider>
        </ActivePluginProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return api;
}

describe('LibraryPage', () => {
  it("shows the Kanji entry for the active course's Japanese plugin", async () => {
    mount([course(2, 'xx'), course(3, 'ja')]);
    await screen.findByRole('link', { name: /^Kanji/ });
    expect(screen.getByRole('link', { name: /^Kanji/ }).getAttribute('href')).toBe(
      '/library/kanji',
    );
    expect(screen.getByRole('link', { name: /^Grammar/ }).getAttribute('href')).toBe(
      '/library/grammar',
    );
    // FR-250: the lists entry, for every course.
    expect(screen.getByRole('link', { name: /^My lists/ }).getAttribute('href')).toBe(
      '/library/lists',
    );
    // FR-245: the topics entry.
    expect(screen.getByRole('link', { name: /^Study by topic/ }).getAttribute('href')).toBe(
      '/library/topics',
    );
    // FR-248: the component entry.
    expect(screen.getByRole('link', { name: /^Study by component/ }).getAttribute('href')).toBe(
      '/library/components',
    );
  });

  it('hides the Kanji entry for a course with an unknown plugin', async () => {
    mount([course(3, 'xx')]);
    await screen.findByRole('heading', { name: 'Library' });
    await act(() => Promise.resolve());
    expect(screen.queryByRole('link', { name: /^Kanji/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /^Study by component/ })).toBeNull();
    screen.getByRole('link', { name: /^Grammar/ });
    // FR-101: the vocabulary list is there for every course.
    expect(screen.getByRole('link', { name: /^Words/ }).getAttribute('href')).toBe(
      '/library/words',
    );
  });

  it('hides the Kanji entry when a stub plugin disables character study', () => {
    render(
      <ActivePluginContext.Provider
        value={{ ...japanese, features: { ...japanese.features, characterStudy: false } }}
      >
        <AppThemeProvider>
          <MemoryRouter>
            <LibraryPage />
          </MemoryRouter>
        </AppThemeProvider>
      </ActivePluginContext.Provider>,
    );
    screen.getByRole('heading', { name: 'Library' });
    expect(screen.queryByRole('link', { name: /^Kanji/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /^Study by component/ })).toBeNull();
    screen.getByRole('link', { name: /^Grammar/ });
    screen.getByRole('link', { name: /^Study by topic/ });
  });

  // FR-246: the plugin's practice modes, one entry each.
  const counters: PracticeModeEntry = {
    id: 'counters',
    title: 'Counters',
    description: 'Pick the right counter.',
    beyond: null,
  };

  it('lists one Practice entry per mode, linking to the mode for the active course', async () => {
    const api = mount(
      [course(3, 'ja')],
      [counters, { ...counters, id: 'dates', title: 'Dates', description: 'Say dates.' }],
    );
    await screen.findByRole('heading', { name: 'Practice' });
    const entries = screen.getAllByRole('link', { name: /^(Counters|Dates)/ });
    expect(entries.map((e) => e.getAttribute('href'))).toEqual([
      '/practice/3/counters',
      '/practice/3/dates',
    ]);
    expect(entries[0]!.textContent).toBe('CountersPick the right counter.');
    expect(api.GET).toHaveBeenCalledWith('/api/v1/courses/{id}/practice-modes', {
      params: { path: { id: '3' } },
    });
  });

  it('shows no Practice heading when the plugin has no modes', async () => {
    mount([course(3, 'ja')], []);
    await screen.findByRole('link', { name: /^Kanji/ });
    await act(() => Promise.resolve());
    expect(screen.queryByRole('heading', { name: 'Practice' })).toBeNull();
  });
});
