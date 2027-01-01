import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { DictionaryEntryDetail, LanguagePlugin } from '@manabi/core';
import { japanese } from '@manabi/lang-ja';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import type { ActivePluginStatus } from '../../state/plugins';
import { ApiContext, SessionProvider } from '../../state/session';
import DictionaryEntryPage from './DictionaryEntryPage';

// FR-271, FR-263: the view-only page of a dictionary entry that is not a course word.

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const entry = {
  id: 42,
  sourceId: '1604890',
  written: '日',
  reading: 'ひ',
  spellings: ['陽'],
  readings: ['か'],
  senses: [
    { partsOfSpeech: ['n'], meanings: ['day', 'sun'] },
    { partsOfSpeech: [], meanings: ['sunshine'] },
  ],
  common: true,
  item: null,
};
const sentence = {
  id: 8,
  text: '日が出る',
  translation: 'The sun rises.',
  tokens: [{ surface: '日', base: '日', reading: 'ひ' }],
  credit: {
    source: 'tatoeba',
    attribution: {
      sentence: { sourceId: '4704', owner: 'yuki', licence: 'CC BY 2.0 FR', url: 'https://x/4704' },
      translation: {
        sourceId: '5012',
        owner: null,
        licence: 'CC BY 2.0 FR',
        url: 'https://x/5012',
      },
    },
    edited: false,
    translationEdited: false,
  },
};
const detail = (over: Partial<DictionaryEntryDetail> = {}) =>
  ({ entry, sentences: [sentence], ...over }) as unknown as DictionaryEntryDetail;

function Where() {
  const { pathname, state } = useLocation();
  return <output data-testid="where">{JSON.stringify({ pathname, state })}</output>;
}

function mount(
  answer: () => Promise<unknown>,
  o: {
    state?: unknown;
    course?: number | null;
    plugin?: LanguagePlugin | null;
    status?: ActivePluginStatus;
  } = {},
) {
  const calls: unknown[][] = [];
  const course = o.course === undefined ? 3 : o.course;
  const api = {
    GET: (url: string, opts?: unknown) => {
      if (url === '/api/v1/me') {
        const settings = learnerSettingsSchema.parse({ activeCourseId: course });
        return Promise.resolve({ id: 1, role: 'learner', settings });
      }
      calls.push([url, opts]);
      return answer();
    },
  } as unknown as ApiClient;
  render(
    <ApiContext.Provider value={api}>
      <SessionProvider>
        <AppThemeProvider>
          <ActivePluginStatusContext.Provider value={o.status ?? 'ready'}>
            <ActivePluginContext.Provider value={o.plugin === undefined ? japanese : o.plugin}>
              <MemoryRouter
                initialEntries={[{ pathname: '/library/dictionary/1604890', state: o.state }]}
              >
                <Routes>
                  <Route path="/library/dictionary/:sourceId" element={<DictionaryEntryPage />} />
                  <Route path="*" element={null} />
                </Routes>
                <Where />
              </MemoryRouter>
            </ActivePluginContext.Provider>
          </ActivePluginStatusContext.Provider>
        </AppThemeProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return calls;
}

describe('DictionaryEntryPage (FR-271)', () => {
  it('shows meanings, readings, an example and credit, with no list or practice buttons', async () => {
    const calls = mount(() => Promise.resolve(detail()));
    await screen.findByRole('heading', { name: '日' });
    expect(calls).toContainEqual([
      '/api/v1/dictionary/entries/{sourceId}',
      { params: { path: { sourceId: '1604890' }, query: { courseId: 3 } } },
    ]);
    screen.getByText('ひ', { selector: 'span' });
    expect(screen.getByText(/陽.*か/, { selector: 'span' }).getAttribute('lang')).toBe('ja');
    expect([...document.querySelectorAll('ol > li')].map((li) => li.textContent)).toEqual([
      'day; sun (n)',
      'sunshine',
    ]);
    screen.getByRole('heading', { name: 'Example' });
    screen.getByText('The sun rises.');
    expect(document.body.textContent).not.toMatch(/Tatoeba #4704/);
    fireEvent.click(screen.getByRole('button', { name: 'Sentence credits' }));
    expect(document.body.textContent).toMatch(/Tatoeba #4704 by yuki/);
    expect(document.body.textContent).toMatch(/Tatoeba #5012 by Tatoeba contributors/);
    expect(screen.queryByRole('button', { name: /Add to list|Practice|Mark|Retire/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Practice/ })).toBeNull();
  });

  it('puts the speech buttons on the word line, beside the heading (#649)', async () => {
    mount(() => Promise.resolve(detail()));
    const heading = await screen.findByRole('heading', { level: 1 });
    const row = heading.parentElement!;
    expect(row.contains(screen.getByRole('button', { name: 'Play word' }))).toBe(true);
    expect(row.contains(screen.getByRole('button', { name: 'Play word slowly' }))).toBe(true);
  });

  it('speaks the word by its entry clip and the example by its sentence clip', async () => {
    const urls: string[] = [];
    const Stub = function (this: object, src: string) {
      urls.push(src);
      Object.assign(this, { play: () => Promise.resolve(), pause() {} });
    };
    const realAudio = globalThis.Audio;
    globalThis.Audio = Stub as unknown as typeof Audio;
    try {
      mount(() => Promise.resolve(detail()));
      await screen.findByRole('heading', { name: '日' });
      const [word, example] = screen.getAllByRole('button', { name: /^Play (word|example)$/ });
      fireEvent.click(word!);
      await waitFor(() => expect(urls).toEqual(['/api/v1/media/audio/entry/42']));
      fireEvent.click(example!);
      await waitFor(() => expect(urls[1]).toBe('/api/v1/media/audio/sentence/8'));
    } finally {
      globalThis.Audio = realAudio;
    }
  });

  it('omits the reading line, also-written forms and example when there are none', async () => {
    mount(() =>
      Promise.resolve(
        detail({
          entry: { ...entry, reading: '日', spellings: [], readings: [] },
          sentences: [],
        } as never),
      ),
    );
    await screen.findByRole('heading', { name: '日' });
    expect(screen.queryByText(/Also:/)).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Example' })).toBeNull();
    expect(document.querySelectorAll('span[lang]')).toHaveLength(0);
  });

  it('leads back to the dictionary, or to the search that opened it', async () => {
    mount(() => Promise.resolve(detail()));
    const back = await screen.findByRole('link', { name: 'Dictionary' });
    expect(back.getAttribute('href')).toBe('/library/dictionary');
    cleanup();
    mount(() => Promise.resolve(detail()), {
      state: { back: { to: '/library/dictionary?q=day&words=all', label: 'Back to search' } },
    });
    const link = await screen.findByRole('link', { name: 'Back to search' });
    expect(link.getAttribute('href')).toBe('/library/dictionary?q=day&words=all');
  });

  it("redirects a course word to its Word page, keeping the page's state", async () => {
    const state = { back: { to: '/library/dictionary?q=day', label: 'Dictionary' } };
    mount(
      () =>
        Promise.resolve(
          detail({
            entry: { ...entry, item: { id: 7, key: 'ja:word:日:ひ', levelCode: 'N5' } },
          } as never),
        ),
      { state },
    );
    await waitFor(() =>
      expect(JSON.parse(screen.getByTestId('where').textContent!)).toEqual({
        pathname: `/library/words/${encodeURIComponent('ja:word:日:ひ')}`,
        state,
      }),
    );
  });

  it('says so when no course is active, without asking the API', async () => {
    const calls = mount(() => Promise.resolve(detail()), { course: null });
    await screen.findByText(/course/i);
    expect(calls).toEqual([]);
    expect(screen.queryByRole('heading', { name: '日' })).toBeNull();
  });

  it('says when the entry cannot be loaded', async () => {
    mount(() => Promise.reject(new Error('boom')));
    await screen.findByRole('alert');
    expect(screen.queryByRole('heading', { name: '日' })).toBeNull();
  });

  it('says when the language is unavailable, failed, or still loading', async () => {
    mount(() => Promise.resolve(detail()), { plugin: null, status: 'none' });
    await screen.findByText(/Words need an active course in a supported language/);
    cleanup();
    mount(() => Promise.resolve(detail()), { plugin: null, status: 'error' });
    await screen.findByRole('alert');
    cleanup();
    mount(() => Promise.resolve(detail()), { plugin: null, status: 'loading' });
    await screen.findByText('Loading…');
  });

  it('shows loading until the entry arrives', async () => {
    mount(() => new Promise(() => {}));
    await screen.findByText('Loading…');
  });
});
