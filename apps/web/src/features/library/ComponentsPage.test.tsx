import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { ComponentEntry, LanguagePlugin, User } from '@manabi/core';
import { japanese } from '@manabi/lang-ja';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import type { ActivePluginStatus } from '../../state/plugins';
import { ApiContext, SessionProvider } from '../../state/session';
import ComponentsPage from './ComponentsPage';

// FR-248: the component grid of the active course. FR-241: only with character study.

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const entry = (
  component: string,
  learned: number,
  total: number,
  named = true,
): ComponentEntry => ({
  component,
  name: named ? 'さんずい' : null,
  meaning: named ? 'water' : null,
  learned,
  total,
});

function mount(
  activeCourseId: number | null,
  components: ComponentEntry[] | 'fail',
  { plugin = japanese as LanguagePlugin | null, status = 'ready' as ActivePluginStatus } = {},
) {
  const me = {
    id: 1,
    role: 'learner',
    settings: learnerSettingsSchema.parse({ activeCourseId }),
  } as User;
  const api = {
    GET: jest.fn((url: string) =>
      url === '/api/v1/me'
        ? Promise.resolve(me)
        : components === 'fail'
          ? Promise.reject({ error: { code: 'internal', message: 'boom', details: null } })
          : Promise.resolve({ components }),
    ),
  };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <SessionProvider>
        <AppThemeProvider>
          <ActivePluginStatusContext.Provider value={status}>
            <ActivePluginContext.Provider value={plugin}>
              <MemoryRouter initialEntries={['/library/components']}>
                <Routes>
                  <Route path="/library/components" element={<ComponentsPage />} />
                </Routes>
              </MemoryRouter>
            </ActivePluginContext.Provider>
          </ActivePluginStatusContext.Provider>
        </AppThemeProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return api;
}

describe('ComponentsPage', () => {
  it('shows the course components with name, meaning and learned counts, linking to each', async () => {
    const api = mount(3, [entry('水', 2, 10), entry('木', 0, 4, false)]);
    await screen.findByRole('heading', { name: 'Study by component' });
    const water = await screen.findByRole('link', { name: /水/ });
    expect(api.GET).toHaveBeenCalledWith('/api/v1/courses/{id}/components', {
      params: { path: { id: '3' } },
    });
    expect(water.getAttribute('href')).toBe('/library/components/%E6%B0%B4');
    expect(water.textContent).toContain('さんずい: water');
    expect(within(water).getByText('さんずい').getAttribute('lang')).toBe('ja');
    within(water).getByText('2 of 10 kanji learned');
    // A component the plugin does not name shows only itself.
    const tree = screen.getByRole('link', { name: /木/ });
    expect(tree.getAttribute('href')).toBe('/library/components/%E6%9C%A8');
    expect(within(tree).queryByText(/:/)).toBeNull();
    within(tree).getByText('0 of 4 kanji learned');
    expect(screen.getByRole('link', { name: 'Library' }).getAttribute('href')).toBe('/library');
  });

  it('says so when the course has no components', async () => {
    mount(3, []);
    expect(
      await screen.findByText('This course has no components shared by two or more kanji yet.'),
    ).toBeTruthy();
  });

  it('asks the learner to choose a course when none is active', async () => {
    mount(null, []);
    expect(
      await screen.findByText('Choose a course on the Learn tab to see its components.'),
    ).toBeTruthy();
  });

  it('is unavailable without character study, and says when the course failed to load', async () => {
    mount(3, [], {
      plugin: { ...japanese, features: { ...japanese.features, characterStudy: false } },
    });
    expect(await screen.findByText("This course's language has no character study.")).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Study by component' })).toBeNull();
    cleanup();
    mount(3, [], { plugin: null, status: 'none' });
    expect(await screen.findByText("This course's language has no character study.")).toBeTruthy();
    cleanup();
    mount(3, [], { plugin: null, status: 'error' });
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Your course could not be loaded. Check your connection and reload the page.',
    );
  });

  it('shows the API problem', async () => {
    mount(3, 'fail');
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
  });
});
