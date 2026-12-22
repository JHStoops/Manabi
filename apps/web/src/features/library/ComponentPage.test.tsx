import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { ComponentDetail, Item, LanguagePlugin, User } from '@manabi/core';
import { japanese } from '@manabi/lang-ja';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import type { ActivePluginStatus } from '../../state/plugins';
import { ApiContext, SessionProvider } from '../../state/session';
import ComponentPage from './ComponentPage';

// FR-248: a component's family with stages, and the Practise link. FR-241: character study only.

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const kanji = (id: number, character: string, meaning: string) =>
  ({
    id,
    key: `ja:kanji:${character}`,
    type: 'kanji',
    levelCode: 'N5',
    data: {
      character,
      meanings: [meaning],
      onReadings: [],
      kunReadings: [],
      strokeCount: 4,
      components: ['水'],
    },
    overrides: {},
  }) as unknown as Item;

const detail = (taught: [boolean, boolean], name: string | null = 'さんずい'): ComponentDetail => ({
  component: '水',
  name,
  meaning: name && 'water',
  learned: 1,
  total: 2,
  members: [
    { item: kanji(1, '海', 'sea'), stage: 2, taught: taught[0] },
    { item: kanji(2, '池', 'pond'), stage: null, taught: taught[1] },
  ],
});

function mount(
  result: ComponentDetail | 'fail',
  {
    activeCourseId = 3 as number | null,
    plugin = japanese as LanguagePlugin | null,
    status = 'ready' as ActivePluginStatus,
  } = {},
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
        : result === 'fail'
          ? Promise.reject({
              error: { code: 'not_found', message: 'Component not found', details: null },
            })
          : Promise.resolve(result),
    ),
  };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <SessionProvider>
        <AppThemeProvider>
          <ActivePluginStatusContext.Provider value={status}>
            <ActivePluginContext.Provider value={plugin}>
              <MemoryRouter initialEntries={['/library/components/%E6%B0%B4']}>
                <Routes>
                  <Route path="/library/components/:component" element={<ComponentPage />} />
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

describe('ComponentPage', () => {
  it('shows the family with meanings and stages and links to practise it', async () => {
    const api = mount(detail([true, true]));
    await screen.findByRole('heading', { name: /水 さんずい: water/ });
    expect(api.GET).toHaveBeenCalledWith('/api/v1/courses/{id}/components/{component}', {
      params: { path: { id: '3', component: '水' } },
    });
    screen.getByText('1 of 2 kanji learned');
    expect(screen.getByRole('link', { name: 'Practise' }).getAttribute('href')).toBe(
      '/component/3/%E6%B0%B4',
    );
    const members = within(screen.getByRole('list', { name: 'Kanji with this component' }));
    expect(members.getAllByRole('listitem')).toHaveLength(2);
    members.getByText('sea');
    members.getByText('pond');
    expect(members.getAllByText('Learning')).toHaveLength(1);
    expect(members.getAllByText('Not started')).toHaveLength(1);
    expect(members.getByRole('link', { name: /^海, .*sea$/ }).getAttribute('href')).toBe(
      `/library/kanji/${encodeURIComponent('ja:kanji:海')}`,
    );
    expect(screen.getByRole('link', { name: 'Study by component' }).getAttribute('href')).toBe(
      '/library/components',
    );
  });

  it('shows only the component when the plugin names none', async () => {
    mount(detail([true, true], null));
    const heading = await screen.findByRole('heading', { level: 1 });
    expect(heading.textContent).toBe('水');
  });

  it('offers no Practise link when no lesson teaches any kanji, but still when some do', async () => {
    mount(detail([false, false]));
    await screen.findByText('No lesson teaches these kanji yet, so there is nothing to practise.');
    expect(screen.queryByRole('link', { name: 'Practise' })).toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    cleanup();
    mount(detail([false, true]));
    await screen.findByRole('link', { name: 'Practise' });
  });

  it('asks the learner to choose a course when none is active', async () => {
    mount(detail([true, true]), { activeCourseId: null });
    expect(
      await screen.findByText('Choose a course on the Learn tab to see its components.'),
    ).toBeTruthy();
  });

  it('is unavailable without character study', async () => {
    mount(detail([true, true]), {
      plugin: { ...japanese, features: { ...japanese.features, characterStudy: false } },
    });
    expect(await screen.findByText("This course's language has no character study.")).toBeTruthy();
    cleanup();
    mount(detail([true, true]), { plugin: null, status: 'none' });
    expect(await screen.findByText("This course's language has no character study.")).toBeTruthy();
  });

  it('shows the API problem, and a course that failed to load', async () => {
    mount('fail');
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
    cleanup();
    mount(detail([true, true]), { plugin: null, status: 'error' });
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Your course could not be loaded. Check your connection and reload the page.',
    );
  });
});
