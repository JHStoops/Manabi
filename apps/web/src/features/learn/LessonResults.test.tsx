import { cleanup, render, screen } from '@testing-library/react';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { User } from '@manabi/core';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ApiContext, SessionProvider } from '../../state/session';
import { LessonResults } from './LessonResults';

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

describe('LessonResults', () => {
  it('shows progress within the level', () => {
    render(
      <AppThemeProvider>
        <LessonResults totalXp={350} />
      </AppThemeProvider>,
    );
    expect(screen.getByText('Level 3')).toBeTruthy();
    const bar = screen.getByRole('progressbar', { name: 'Progress to level 4' });
    expect(bar.getAttribute('value')).toBe('50');
    expect(bar.getAttribute('max')).toBe('300');
    expect(screen.getByText('50 / 300 XP to level 4')).toBeTruthy();
  });

  // FR-250: the items the lesson taught, each with its own "Add to list".
  it('lists the taught items with Add to list, and nothing when none were taught', async () => {
    const user = { id: 1, settings: learnerSettingsSchema.parse({ activeCourseId: 3 }) } as User;
    const api = { GET: jest.fn(() => Promise.resolve(user)) } as unknown as ApiClient;
    render(
      <ApiContext.Provider value={api}>
        <SessionProvider>
          <AppThemeProvider>
            <LessonResults
              totalXp={350}
              lang="ja"
              taught={[
                { key: 'ja:word:水', term: '水' },
                { key: 'ja:word:米', term: '米' },
              ]}
            />
          </AppThemeProvider>
        </SessionProvider>
      </ApiContext.Provider>,
    );
    screen.getByRole('heading', { name: 'Taught in this lesson' });
    expect(screen.getByText('水').getAttribute('lang')).toBe('ja');
    await screen.findByRole('button', { name: 'Add to list: 水' });
    screen.getByRole('button', { name: 'Add to list: 米' });
    cleanup();
    render(
      <AppThemeProvider>
        <LessonResults totalXp={350} />
      </AppThemeProvider>,
    );
    expect(screen.queryByRole('heading', { name: 'Taught in this lesson' })).toBeNull();
  });
});
