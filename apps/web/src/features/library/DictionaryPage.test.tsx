import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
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

function mount(
  answer: (q: DictionaryQuery) => { items: DictionaryEntry[]; nextCursor: string | null },
  ui = <DictionaryPage />,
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
              <MemoryRouter>{ui}</MemoryRouter>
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
