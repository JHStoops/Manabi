import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import { STAGE_BANDS, learnerSettingsSchema } from '@manabi/core';
import type { LibraryItem, LibraryItemsQuery, User } from '@manabi/core';
import { japanese } from '@manabi/lang-ja';
import { spanish } from '@manabi/lang-es';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { ApiContext, SessionProvider } from '../../state/session';
import VocabularyPage, { wordsQuery } from './VocabularyPage';

// FR-101, FR-102: the vocabulary list, its three search modes and its level and stage filters.
// Paging, retries and stale responses are shared with the kanji grid (CharacterLibraryPage.test).

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const settings = (activeCourseId: number | null) =>
  ({ id: 1, role: 'learner', settings: learnerSettingsSchema.parse({ activeCourseId }) }) as User;

let nextId = 1;
const word = (
  written: string,
  reading: string,
  meaning: string,
  level: string,
  stage: number | null,
): LibraryItem => ({
  id: nextId++,
  key: `ja:word:${written}`,
  type: 'word',
  levelCode: level,
  stage: stage as never,
  data: { written, reading, senses: [{ partsOfSpeech: ['noun'], meanings: [meaning] }] },
});

const course = [
  word('水', 'みず', 'water', 'N5', 2),
  word('食べる', 'たべる', 'to eat', 'N5', null),
  word('ありがとう', 'ありがとう', 'thank you', 'N5', 6),
  word('海外', 'かいがい', 'overseas', 'N4', 7),
];

/** The server's search and filters, in memory: enough to show the page sends the right query. */
function serve(q: LibraryItemsQuery) {
  return course.filter((i) => {
    const d = i.data as { written: string; reading: string; senses: { meanings: string[] }[] };
    if (i.type !== q.type) return false;
    if (q.level && i.levelCode !== q.level) return false;
    if (q.stage === 'not_started' && i.stage !== null) return false;
    if (q.stage && q.stage !== 'not_started') {
      const [lo, hi] = STAGE_BANDS[q.stage]!;
      if (i.stage === null || i.stage < lo || i.stage > hi) return false;
    }
    if (q.q) {
      const terms = [d.written, d.reading, ...d.senses.flatMap((s) => s.meanings)];
      if (!terms.some((t) => t.includes(q.q!))) return false;
    }
    return true;
  });
}

function mount(
  me = settings(3),
  {
    pageSize = 100,
    failFirst = false,
    status = 'ready' as 'ready' | 'error',
    plugin = japanese,
    items = undefined as LibraryItem[] | undefined,
  } = {},
) {
  let failures = failFirst ? 1 : 0;
  const queries: LibraryItemsQuery[] = [];
  const api = {
    GET: (url: string, opts?: { params: { query: LibraryItemsQuery } }) => {
      if (url === '/api/v1/me') return Promise.resolve(me);
      if (url === '/api/v1/courses/{id}/path') {
        return Promise.resolve({ sections: [{ levelCode: 'N5' }, { levelCode: 'N4' }] });
      }
      const query = opts!.params.query;
      queries.push(query);
      if (failures-- > 0) {
        return Promise.reject({ error: { code: 'internal', message: 'boom', details: null } });
      }
      const matching = items ?? serve(query);
      const start = query.cursor ? Number(query.cursor) : 0;
      const end = start + Math.min(query.limit, pageSize);
      return Promise.resolve({
        items: matching.slice(start, end),
        nextCursor: end < matching.length ? String(end) : null,
      });
    },
  } as unknown as ApiClient;
  render(
    <ApiContext.Provider value={api}>
      <SessionProvider>
        <AppThemeProvider>
          <ActivePluginStatusContext.Provider value={status}>
            <ActivePluginContext.Provider value={status === 'ready' ? plugin : null}>
              <MemoryRouter initialEntries={['/library/words']}>
                <Routes>
                  <Route path="/library/words" element={<VocabularyPage />} />
                </Routes>
              </MemoryRouter>
            </ActivePluginContext.Provider>
          </ActivePluginStatusContext.Provider>
        </AppThemeProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return queries;
}

const shown = () =>
  within(screen.getByRole('list', { name: 'Words' }))
    .queryAllByRole('link')
    .map((a) => a.querySelector('[lang]')!.textContent);

async function loaded(...words: string[]) {
  await waitFor(() => expect(shown()).toEqual(words));
}

const search = (text: string) =>
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), {
    target: { value: text },
  });

describe('VocabularyPage', () => {
  it("lists every word with its reading, meaning and stage, linking to the word's page", async () => {
    const queries = mount();
    await loaded('水', '食べる', 'ありがとう', '海外');
    expect(queries[0]).toMatchObject({ courseId: 3, type: 'word' });
    const water = screen.getByRole('link', {
      name: /^水 .*みず.*water.*Learning|^水 .*Learning.*water/,
    });
    expect(water.getAttribute('href')).toBe('/library/words/ja%3Aword%3A%E6%B0%B4');
    within(water).getByText('みず');
    within(water).getByText('water');
    within(water).getByText('Learning');
    // A word written only in kana is not repeated as its reading.
    within(screen.getByRole('link', { name: /^ありがとう .*thank you/ })).getByText('thank you');
  });

  it('shows a kana-section word with its kana reading only, no romaji (FR-141)', async () => {
    mount(settings(3), { items: [word('雨', 'あめ', 'rain', 'kana', null)] });
    await loaded('雨');
    screen.getByRole('link', { name: /^雨 .*あめ/ });
  });

  // #368: a row reads its word through the course plugin, not lang-ja's data shape.
  it("lists a Spanish course's words with their meanings", async () => {
    const agua: LibraryItem = {
      id: 50,
      key: 'es:word:agua',
      type: 'word',
      levelCode: 'A1',
      stage: null,
      data: {
        written: 'agua',
        gender: 'f',
        senses: [{ partsOfSpeech: ['noun'], meanings: ['water'] }],
      },
    };
    mount(settings(3), { plugin: spanish, items: [agua] });
    await loaded('el agua');
    const row = screen.getByRole('link', { name: /^el agua .*water/ });
    within(row).getByText('water');
    expect(within(row).getByText('el agua').closest('[lang]')?.getAttribute('lang')).toBe('es');
  });

  it('offers Add to list on each row, named for its word (FR-250)', async () => {
    mount();
    await loaded('水', '食べる', 'ありがとう', '海外');
    await screen.findByRole('button', { name: 'Add to list: 水' });
    expect(screen.getAllByRole('button', { name: /^Add to list: / })).toHaveLength(4);
  });

  it.each([
    ['Japanese', '食べ', '食べる'],
    ['reading', 'かいがい', '海外'],
    ['English', 'water', '水'],
  ])('searches by %s', async (_mode, text, match) => {
    const queries = mount();
    await loaded('水', '食べる', 'ありがとう', '海外');
    search(text);
    await loaded(match);
    expect(queries.at(-1)!.q).toBe(text);
  });

  it('filters by level from the course path', async () => {
    mount();
    await loaded('水', '食べる', 'ありがとう', '海外');
    const level = screen.getByRole('combobox', { name: 'Level' });
    await within(level).findByRole('option', { name: 'N4' });
    fireEvent.change(level, { target: { value: 'N4' } });
    await loaded('海外');
  });

  it('filters by stage band, including not started', async () => {
    mount();
    await loaded('水', '食べる', 'ありがとう', '海外');
    const stage = screen.getByRole('combobox', { name: 'Stage' });
    fireEvent.change(stage, { target: { value: 'not_started' } });
    await loaded('食べる');
    fireEvent.change(stage, { target: { value: 'mastered' } });
    await loaded('海外');
  });

  it('combines a filter with search and says when nothing matches', async () => {
    mount();
    await loaded('水', '食べる', 'ありがとう', '海外');
    fireEvent.change(screen.getByRole('combobox', { name: 'Level' }), {
      target: { value: 'N4' },
    });
    search('water');
    await screen.findByText('No words match.');
    expect(shown()).toEqual([]);
  });

  it('loads the next page when the list reaches the end of what is loaded', async () => {
    const queries = mount(settings(3), { pageSize: 2 });
    await loaded('水', '食べる', 'ありがとう', '海外');
    expect(queries.map((q) => q.cursor)).toEqual([undefined, '2']);
  });

  it('shows an API error and retries', async () => {
    mount(settings(3), { failFirst: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await loaded('水', '食べる', 'ありがとう', '海外');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says so when the course failed to load', async () => {
    mount(settings(3), { status: 'error' });
    expect((await screen.findByRole('alert')).textContent).toMatch(/course/i);
  });

  it('asks for a course when none is active', async () => {
    mount(settings(null));
    await screen.findByText('Choose a course on the Learn tab to see its words.');
  });

  it('leaves out empty filters and trims the search', () => {
    expect(wordsQuery(3, { level: '', stage: '' }, '  ')).toEqual({
      courseId: 3,
      type: 'word',
      limit: 100,
      level: undefined,
      stage: undefined,
      q: undefined,
    });
    expect(wordsQuery(3, { level: 'N5', stage: 'strong' }, ' みず ')).toMatchObject({
      level: 'N5',
      stage: 'strong',
      q: 'みず',
    });
  });
});
