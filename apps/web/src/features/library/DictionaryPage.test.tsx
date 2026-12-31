import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { DictionaryEntry, DictionaryQuery } from '@manabi/core';
import { japanese } from '@manabi/lang-ja';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { ApiContext, SessionProvider } from '../../state/session';
import DictionaryPage from './DictionaryPage';
import { SpeechProvider } from '../audio/speech';
import { DictionaryWords } from './DictionaryWords';

// FR-263, FR-264: the dictionary search, its common/all switch and its entries.

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const entry = (id: number, written: string, extra: Partial<DictionaryEntry> = {}) => ({
  id,
  sourceId: String(id),
  written,
  reading: 'しか',
  spellings: [],
  readings: [],
  senses: [{ partsOfSpeech: ['n'], meanings: ['deer', 'cervid'] }],
  common: true,
  item: null,
  ...extra,
});
const deer = entry(1, '鹿', { item: { id: 7, key: 'ja:word:鹿:しか', levelCode: 'N1' } });
const rare = entry(2, '紅葉鳥', { common: false, spellings: ['黄葉鳥'] });

/** Shows where the router is, and the state the last link carried. */
function Where() {
  const { pathname, search, state } = useLocation();
  return <output data-testid="where">{JSON.stringify({ pathname, search, state })}</output>;
}
const where = () =>
  JSON.parse(screen.getByTestId('where').textContent!) as {
    pathname: string;
    search: string;
    state: unknown;
  };

function mount(
  answer: (q: DictionaryQuery) => { items: DictionaryEntry[]; nextCursor: string | null },
  ui = <DictionaryPage />,
  at = '/',
) {
  const queries: DictionaryQuery[] = [];
  const api = {
    GET: (url: string, opts?: { params: { query: DictionaryQuery } }) => {
      if (url === '/api/v1/me') {
        const settings = learnerSettingsSchema.parse({ activeCourseId: 3 });
        return Promise.resolve({ id: 1, role: 'learner', settings });
      }
      queries.push(opts!.params.query);
      return Promise.resolve(answer(opts!.params.query));
    },
  } as unknown as ApiClient;
  render(
    <ApiContext.Provider value={api}>
      <SessionProvider>
        <AppThemeProvider>
          <ActivePluginStatusContext.Provider value="ready">
            <ActivePluginContext.Provider value={japanese}>
              <MemoryRouter initialEntries={[at]}>
                {ui}
                <Where />
              </MemoryRouter>
            </ActivePluginContext.Provider>
          </ActivePluginStatusContext.Provider>
        </AppThemeProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return queries;
}
const type = async (value: string) =>
  fireEvent.change(await screen.findByRole('searchbox'), { target: { value } });

describe('DictionaryPage (FR-263)', () => {
  it('looks a word up among common words, then all, with levels and course links', async () => {
    const queries = mount((q) => ({
      items: q.words === 'all' ? [deer, rare] : [deer],
      nextCursor: null,
    }));
    await screen.findByText(/Type a word to look it up/);
    expect(queries).toEqual([]);
    await type(' deer ');

    const link = await screen.findByRole('link', { name: '鹿' });
    expect(link.getAttribute('href')).toBe(
      `/library/words/${encodeURIComponent('ja:word:鹿:しか')}`,
    );
    screen.getByText('N1');
    screen.getByText(/deer; cervid/);
    expect(queries).toEqual([{ courseId: 3, q: 'deer', words: 'common', limit: 30 }]);

    fireEvent.click(screen.getByRole('button', { name: 'All words' }));
    await screen.findByText('紅葉鳥');
    expect(screen.getByText('黄葉鳥').parentElement!.textContent).toBe('Also: 黄葉鳥');
    expect(queries.at(-1)!.words).toBe('all');
    const all = screen.getByRole('button', { name: 'All words' });
    expect(all.getAttribute('aria-pressed')).toBe('true');
  });

  it('offers all words when no common word matches', async () => {
    mount((q) => ({ items: q.words === 'all' ? [rare] : [], nextCursor: null }));
    await type('momijidori');
    await screen.findByText('No common words found.');
    fireEvent.click(screen.getByRole('button', { name: 'Look in all words' }));
    await screen.findByText('紅葉鳥');
    expect(screen.queryByRole('button', { name: 'Look in all words' })).toBeNull();
  });
});

describe('DictionaryPage address, speech and back link (FR-263, FR-130..FR-135)', () => {
  it('has no off-list label and speaks a course word by its item, another by its entry', async () => {
    const urls: string[] = [];
    let afterTest = () => {};
    const Stub = function (this: object, src: string) {
      urls.push(src);
      Object.assign(this, { play: () => Promise.resolve(), pause() {} });
    };
    const realAudio = globalThis.Audio;
    globalThis.Audio = Stub as unknown as typeof Audio;
    afterTest = () => (globalThis.Audio = realAudio);
    mount(() => ({ items: [deer, rare], nextCursor: null }), <DictionaryPage />, '/?q=x&words=all');
    await screen.findByText('紅葉鳥');
    expect(screen.queryByText(/Not on the course/)).toBeNull();
    const play = screen.getAllByRole('button', { name: 'Play word' });
    expect(screen.getAllByRole('button', { name: 'Play word slowly' })).toHaveLength(2);
    fireEvent.click(play[0]!);
    await waitFor(() => expect(urls).toEqual(['/api/v1/media/audio/item/7']));
    fireEvent.click(play[1]!);
    await waitFor(() => expect(urls[1]).toBe('/api/v1/media/audio/entry/2'));
    afterTest();
  });

  it('writes the search to the address and reads it on load', async () => {
    const queries = mount(
      () => ({ items: [deer], nextCursor: null }),
      <DictionaryPage />,
      '/?q=deer',
    );
    await screen.findByRole('link', { name: '鹿' });
    expect(queries[0]).toMatchObject({ q: 'deer', words: 'common' });
    expect(where().search).toBe('?q=deer');

    await type('doe');
    await waitFor(() => expect(where().search).toBe('?q=doe'));
    await type('');
    await waitFor(() => expect(where().search).toBe(''));
  });

  it('keeps the all-words switch in the address', async () => {
    const queries = mount(
      () => ({ items: [deer], nextCursor: null }),
      <DictionaryPage />,
      '/?q=deer',
    );
    await screen.findByRole('link', { name: '鹿' });
    fireEvent.click(screen.getByRole('button', { name: 'All words' }));
    await waitFor(() => expect(where().search).toBe('?q=deer&words=all'));
    await waitFor(() => expect(queries.at(-1)!.words).toBe('all'));
    fireEvent.click(screen.getByRole('button', { name: 'Common words' }));
    await waitFor(() => expect(where().search).toBe('?q=deer'));
  });

  it('opens a word with a back link to this search and the all-words switch', async () => {
    mount(
      () => ({ items: [deer], nextCursor: null }),
      <Routes>
        <Route path="/library/dictionary" element={<DictionaryPage />} />
        <Route path="*" element={null} />
      </Routes>,
      '/library/dictionary?q=deer&words=all',
    );
    fireEvent.click(await screen.findByRole('link', { name: '鹿' }));
    expect(where().state).toEqual({
      back: { to: '/library/dictionary?q=deer&words=all', label: 'Dictionary' },
    });
  });

  it('links a dictionary-only word to its entry page by source id, with the same back link (FR-271)', async () => {
    mount(
      () => ({ items: [{ ...rare, id: 99, sourceId: 'a/b 1' }], nextCursor: null }),
      <Routes>
        <Route path="/library/dictionary" element={<DictionaryPage />} />
        <Route path="*" element={null} />
      </Routes>,
      '/library/dictionary?q=x&words=all',
    );
    const link = await screen.findByRole('link', { name: '紅葉鳥' });
    expect(link.getAttribute('href')).toBe('/library/dictionary/a%2Fb%201');
    fireEvent.click(link);
    expect(where().pathname).toBe('/library/dictionary/a%2Fb%201');
    expect(where().state).toEqual({
      back: { to: '/library/dictionary?q=x&words=all', label: 'Dictionary' },
    });
  });

  it("opens a character's word with a back link labelled by the character", async () => {
    mount(
      () => ({ items: [deer], nextCursor: null }),
      <SpeechProvider locale="ja-JP">
        <DictionaryWords query={{ courseId: 3, character: '鹿' }} lang="ja" backLabel="鹿" />
      </SpeechProvider>,
      '/library/kanji/k',
    );
    fireEvent.click(await screen.findByRole('link', { name: '鹿' }));
    expect(where().state).toEqual({ back: { to: '/library/kanji/k', label: '鹿' } });
  });
});

describe('DictionaryWords (FR-264)', () => {
  it("lists a character's words, more on request", async () => {
    const queries = mount(
      (q) => (q.cursor ? { items: [rare], nextCursor: null } : { items: [deer], nextCursor: 'MQ' }),
      <SpeechProvider locale="ja-JP">
        <DictionaryWords query={{ courseId: 3, character: '鹿' }} lang="ja" backLabel="鹿" />
      </SpeechProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Show more' }));
    await screen.findByText('紅葉鳥');
    screen.getByText('鹿');
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
    expect(queries.map((q) => q.cursor)).toEqual([undefined, 'MQ']);
    expect(queries[0]!.character).toBe('鹿');
  });
});
