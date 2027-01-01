import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { LanguagePlugin, LibraryItem, LibraryItemDetail } from '@manabi/core';
import { japanese } from '@manabi/lang-ja';
import '../../i18n';
import type { ActivePluginStatus } from '../../state/plugins';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { ApiContext, SessionProvider } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import KanjiDetailPage from './KanjiDetailPage';

// FR-070, FR-071, FR-241, IF-03: each block of the kanji detail page, from fixture data.

jest.mock('../strokes/StrokeCanvas', () => ({
  StrokeCanvas: ({ mode }: { mode: string }) => <div data-testid="canvas">{mode}</div>,
}));

beforeEach(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const base = { id: 1, levelCode: 'N5' as const, stage: 5 as number | null };
const kanji = (key: string, character: string, data: object = {}): LibraryItem =>
  ({
    ...base,
    key,
    type: 'kanji',
    data: {
      character,
      meanings: ['eat'],
      onReadings: ['ショク'],
      kunReadings: ['た.べる', 'く.う'],
      strokeCount: 9,
      components: ['人', '良'],
      ...data,
    },
  }) as LibraryItem;
const word = (key: string, written: string, stage: number | null): LibraryItem =>
  ({
    ...base,
    key,
    type: 'word',
    stage,
    data: { written, reading: 'たべる', senses: [{ meanings: ['to eat'] }] },
  }) as LibraryItem;

const detail: LibraryItemDetail = {
  ...kanji('ja:kanji:食', '食'),
  taught: true,
  note: null,
  facets: [],
  links: [
    { kind: 'component', direction: 'outgoing', item: kanji('ja:kanji:良', '良') },
    { kind: 'contains', direction: 'incoming', item: word('ja:word:a', '食べない', null) },
    { kind: 'contains', direction: 'incoming', item: word('ja:word:b', '食べる', 4) },
  ],
  sentences: [
    {
      id: 1,
      text: '食べる',
      translation: 'I eat.',
      tokens: [{ surface: '食べる', base: '食べる', reading: 'たべる' }],
      credit: {
        source: 'tatoeba' as const,
        attribution: {
          sentence: {
            sourceId: '1',
            owner: 'yuki',
            url: 'https://tatoeba.org/sentences/show/1',
            licence: 'CC BY 2.0 FR',
            datasetVersion: '2026-11-09',
          },
          translation: {
            sourceId: '2',
            owner: null,
            url: 'https://tatoeba.org/sentences/show/2',
            licence: 'CC BY 2.0 FR',
            datasetVersion: '2026-11-09',
          },
        },
        edited: false,
        translationEdited: false,
      },
    },
  ],
};

function mount(
  found: LibraryItemDetail | Error,
  plugin: LanguagePlugin | null = japanese,
  status: ActivePluginStatus = 'ready',
) {
  const api = {
    GET: () => (found instanceof Error ? Promise.reject(found) : Promise.resolve(found)),
  } as unknown as ApiClient;
  render(
    <ApiContext.Provider value={api}>
      <AppThemeProvider>
        <ActivePluginStatusContext.Provider value={status}>
          <ActivePluginContext.Provider value={plugin}>
            <MemoryRouter initialEntries={['/library/kanji/ja:kanji:食']}>
              <Routes>
                <Route path="/library/kanji/:key" element={<KanjiDetailPage />} />
              </Routes>
            </MemoryRouter>
          </ActivePluginContext.Provider>
        </ActivePluginStatusContext.Provider>
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
}

describe('KanjiDetailPage', () => {
  // FR-263: the dictionary words under the kanji open with a back link to this page.
  it('opens a dictionary word with a back link to the kanji page', async () => {
    const deer = {
      id: 1,
      written: '食べる',
      reading: 'たべる',
      spellings: [],
      readings: [],
      senses: [{ partsOfSpeech: ['v1'], meanings: ['to eat'] }],
      common: true,
      item: { id: 7, key: 'ja:word:食べる:たべる', levelCode: 'N5' },
    };
    const api = {
      GET: (url: string) => {
        if (url === '/api/v1/me') {
          return Promise.resolve({
            id: 1,
            role: 'learner',
            settings: learnerSettingsSchema.parse({ activeCourseId: 3 }),
          });
        }
        return Promise.resolve(
          url === '/api/v1/dictionary' ? { items: [deer], nextCursor: null } : detail,
        );
      },
    } as unknown as ApiClient;
    const Where = () => <output data-testid="where">{JSON.stringify(useLocation().state)}</output>;
    render(
      <ApiContext.Provider value={api}>
        <SessionProvider>
          <AppThemeProvider>
            <ActivePluginStatusContext.Provider value="ready">
              <ActivePluginContext.Provider value={japanese}>
                <MemoryRouter initialEntries={['/library/kanji/ja:kanji:食']}>
                  <Routes>
                    <Route path="/library/kanji/:key" element={<KanjiDetailPage />} />
                    <Route path="*" element={<Where />} />
                  </Routes>
                </MemoryRouter>
              </ActivePluginContext.Provider>
            </ActivePluginStatusContext.Provider>
          </AppThemeProvider>
        </SessionProvider>
      </ApiContext.Provider>,
    );
    const section = (await screen.findByRole('heading', { name: 'More words in the dictionary' }))
      .parentElement!;
    fireEvent.click(await within(section).findByRole('link', { name: '食べる' }));
    expect(JSON.parse(screen.getByTestId('where').textContent!)).toEqual({
      back: { to: '/library/kanji/ja:kanji:食', label: '食' },
    });
  });

  // FR-239: an example's credit opens from its info button.
  it('shows the credit of an example sentence', async () => {
    mount(detail);
    fireEvent.click(await screen.findByRole('button', { name: 'Sentence credits' }));
    screen.getByRole('link', { name: 'Tatoeba #1 by yuki' });
  });

  it('says the course could not be loaded when the courses failed (#263)', async () => {
    mount(detail, null, 'error');
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Your course could not be loaded. Check your connection and reload the page.',
    );
  });

  it('says there is no character study once the plugin is known to be absent, not Loading (#260, FR-241)', async () => {
    mount(detail, null, 'none');
    await screen.findByText("This course's language has no character study.");
    expect(screen.queryByText('Loading…')).toBeNull();
  });

  it('keeps showing Loading while the plugin is still being looked up (#260)', async () => {
    mount(detail, null, 'loading');
    await act(() => Promise.resolve());
    screen.getByText('Loading…');
  });

  it('gives the back link a 44 px tap target (#260, IF-03)', async () => {
    mount(detail);
    const style = getComputedStyle(await screen.findByRole('link', { name: 'Kanji' }));
    expect(style.minHeight).toBe('44px');
    expect(style.minWidth).toBe('44px');
  });

  it('shows the header, meanings and readings with okurigana and the first-taught one marked', async () => {
    mount(detail);
    await screen.findByRole('heading', { name: 'eat', level: 1 });
    screen.getByText('N5 · 9 strokes · Stage 5');
    const on = screen.getByText('ショク', { exact: false });
    expect(on.textContent).toContain('(taught first)');
    // た.べる: the okurigana べる is its own element, without the dot.
    expect(screen.getAllByText('べる')[0]!.tagName).toBe('SPAN');
    expect(screen.queryByText(/た\.べ/)).toBeNull();
  });

  it("marks the kanji, readings and words with the plugin's language, not a hardcoded one (#364)", async () => {
    mount(detail, { ...japanese, code: 'xx' });
    await screen.findByRole('heading', { name: 'eat', level: 1 });
    expect(document.querySelectorAll('[lang="ja"]')).toHaveLength(0);
    expect(document.querySelectorAll('[lang="xx"]').length).toBeGreaterThan(0);
  });

  it('shows a kanji whose stored data leaves out the component list', async () => {
    const bare = kanji('ja:kanji:一', '一');
    delete (bare.data as Record<string, unknown>).components;
    mount({ ...detail, ...bare, links: [] });
    await screen.findByRole('heading', { name: 'eat', level: 1 });
    expect(screen.queryByRole('heading', { name: 'Components' })).toBeNull();
  });

  it('links components to their kanji pages and shows unlinked parts as text', async () => {
    mount(detail);
    expect((await screen.findByRole('link', { name: '良' })).getAttribute('href')).toBe(
      '/library/kanji/ja:kanji:良',
    );
    // The imported radical comes first and is labelled; a part without a course item is plain text.
    expect(screen.getByText('(radical)', { exact: false }).closest('li')!.textContent).toBe(
      '人 (radical)',
    );
  });

  it('links the radical to its component page, URL-encoded (FR-248)', async () => {
    mount(detail);
    const radical = (await screen.findByText('(radical)', { exact: false })).closest('li')!;
    expect(within(radical).getByRole('link', { name: '人' }).getAttribute('href')).toBe(
      '/library/components/%E4%BA%BA',
    );
  });

  it('lists words with their stage, started ones first', async () => {
    mount(detail);
    const items = await screen.findAllByText(/to eat/);
    expect(items[0]!.textContent).toContain('Stage 4');
    expect(items[1]!.textContent).toContain('Not started');
    // FR-093 (owner decision on #76): a listed word opens its word card.
    expect(within(items[0]!.closest('li')!).getByRole('button', { name: '食べる' })).toBeTruthy();
  });

  it('gives component links and listed words a 44 px tap target', async () => {
    mount(detail);
    const words = await screen.findAllByText(/to eat/);
    for (const target of [
      await screen.findByRole('link', { name: '良' }),
      ...words.map((el) => el.closest('li')!.querySelector('[role="button"]')!),
    ]) {
      const style = getComputedStyle(target);
      expect(style.minHeight).toBe('44px');
      expect(style.minWidth).toBe('44px');
    }
  });

  it('shows no kanji study for a plugin without character study, and waits for the plugin', async () => {
    mount(detail, { ...japanese, features: { ...japanese.features, characterStudy: false } });
    await screen.findByText("This course's language has no character study.");
    expect(screen.queryByTestId('canvas')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'eat' })).toBeNull();
    cleanup();
    mount(detail, null);
    await act(() => Promise.resolve());
    screen.getByText('Loading…');
  });

  it('shows the example sentences', async () => {
    mount(detail);
    await screen.findByText('I eat.');
  });

  it('switches the stroke canvas between animation and trace mode', async () => {
    mount(detail);
    expect((await screen.findByTestId('canvas')).textContent).toBe('animate');
    fireEvent.click(screen.getByRole('button', { name: 'Practice drawing' }));
    expect(screen.getByTestId('canvas').textContent).toBe('trace');
    fireEvent.click(screen.getByRole('button', { name: 'Watch stroke order' }));
    expect(screen.getByTestId('canvas').textContent).toBe('animate');
  });

  it('says so for an item that is not a kanji, and for a failed load', async () => {
    mount({ ...detail, type: 'word' });
    await screen.findByText('This item is not a kanji.');
    cleanup();
    mount(new Error('x'));
    await screen.findByRole('alert');
  });
});
