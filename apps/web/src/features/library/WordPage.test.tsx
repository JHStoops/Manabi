import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { User } from '@manabi/core';
import type { LanguagePlugin } from '@manabi/core';
import { japanese } from '@manabi/lang-ja';
import { spanish } from '@manabi/lang-es';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ActivePluginContext } from '../../state/plugins';
import { ApiContext, SessionProvider } from '../../state/session';
import WordPage from './WordPage';

// FR-100: reading, meanings, part of speech, example sentence and kanji links; FR-102: stage.

beforeAll(() => {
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
const kanjiLink = (character: string) => ({
  kind: 'contains',
  direction: 'outgoing',
  item: { id: 9, key: `ja:kanji:${character}`, type: 'kanji', data: { character }, stage: null },
});
const detail = (links: unknown[], stage: number | null = 3) => ({
  id: 1,
  key: 'ja:word:日本:にほん',
  type: 'word',
  data: {
    written: '日本',
    reading: 'にほん',
    senses: [{ partsOfSpeech: ['n'], meanings: ['Japan'] }],
  },
  stage,
  taught: true,
  note: null,
  facets: [],
  links,
  sentences: [
    {
      id: 1,
      text: '日本へ行く',
      translation: 'I go to Japan.',
      tokens: [{ surface: '日本', base: '日本', reading: 'にほん' }],
      credit: null,
    },
  ],
});

function mount(body: unknown, plugin: LanguagePlugin = japanese, state?: unknown) {
  const GET = jest.fn((url: string) =>
    url === '/api/v1/me'
      ? Promise.resolve(user)
      : Promise.resolve(url === '/api/v1/items/learned' ? { keys: [] } : body),
  );
  render(
    <ApiContext.Provider value={{ GET } as unknown as ApiClient}>
      <SessionProvider>
        <ActivePluginContext.Provider value={plugin}>
          <AppThemeProvider>
            <MemoryRouter
              initialEntries={[{ pathname: '/library/words/ja:word:日本:にほん', state }]}
            >
              <Routes>
                <Route path="/library/words/:key" element={<WordPage />} />
              </Routes>
            </MemoryRouter>
          </AppThemeProvider>
        </ActivePluginContext.Provider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return GET;
}

function expectTapTarget(link: HTMLElement) {
  const style = getComputedStyle(link);
  expect(style.minHeight).toBe('44px');
  expect(style.minWidth).toBe('44px');
}

describe('WordPage', () => {
  it('puts the speech buttons on the word line, beside the heading (#649)', async () => {
    mount(detail([kanjiLink('日')]));
    const heading = await screen.findByRole('heading', { level: 1 });
    const row = heading.parentElement!;
    expect(row.contains(screen.getByRole('button', { name: 'Play word' }))).toBe(true);
    expect(row.contains(screen.getByRole('button', { name: 'Play word slowly' }))).toBe(true);
  });

  it('shows the word with a link to each of its kanji', async () => {
    const GET = mount(detail([kanjiLink('日'), kanjiLink('本')]));
    await screen.findByRole('heading', { name: '日本' });
    expect(GET).toHaveBeenCalledWith('/api/v1/items/{key}', {
      params: { path: { key: 'ja:word:日本:にほん' } },
    });
    screen.getByText('Japan');
    screen.getByText('(n)');
    screen.getByText('Stage 3');
    screen.getByText('I go to Japan.');
    expect(screen.getByRole('link', { name: '日' }).getAttribute('href')).toBe(
      '/library/kanji/ja%3Akanji%3A%E6%97%A5',
    );
    screen.getByRole('link', { name: '本' });
  });

  it('shows only the taught meanings, never the also-accepted answers (FR-229, #304)', async () => {
    const body = detail([]);
    body.data = {
      ...body.data,
      alsoAccepted: { meaning: ['Nippon'], reading: ['にっぽん'] },
    } as never;
    mount(body);
    await screen.findByText('Japan');
    expect(document.body.textContent).not.toMatch(/Nippon|にっぽん/);
  });

  it('has 44 px back and kanji links (#263, IF-03)', async () => {
    mount(detail([kanjiLink('日')]));
    expectTapTarget(await screen.findByRole('link', { name: 'Words' }));
    expectTapTarget(screen.getByRole('link', { name: '日' }));
  });

  // FR-263: the page that opened this one says where back leads.
  it('leads back to the page that opened it, search included', async () => {
    mount(detail([]), japanese, {
      back: { to: '/library/dictionary?q=mizu&words=all', label: 'Dictionary' },
    });
    const back = await screen.findByRole('link', { name: 'Dictionary' });
    expect(back.getAttribute('href')).toBe('/library/dictionary?q=mizu&words=all');
  });

  it.each([
    ['no state', undefined],
    ['a non-string address', { back: { to: 5, label: 'Dictionary' } }],
    ['a protocol-relative address', { back: { to: '//evil.example', label: 'Dictionary' } }],
    [
      'an address that is not a path',
      { back: { to: 'https://evil.example', label: 'Dictionary' } },
    ],
    ['no label', { back: { to: '/library/dictionary' } }],
    ['a non-string label', { back: { to: '/library/dictionary', label: 3 } }],
  ])('leads back to the words list for %s', async (_name, state) => {
    mount(detail([]), japanese, state);
    const back = await screen.findByRole('link', { name: 'Words' });
    expect(back.getAttribute('href')).toBe('/library/words');
  });

  it('offers Add to list for the word (FR-250)', async () => {
    mount(detail([]));
    await screen.findByRole('button', { name: 'Add to list' });
  });

  it('omits the kanji section for a kana word and says when not started', async () => {
    mount(detail([], null));
    await screen.findByText('Not started');
    expect(screen.queryByRole('heading', { name: 'Kanji' })).toBeNull();
  });

  // #368: the page reads a Spanish word through its plugin.
  it('shows a Spanish word with its meaning', async () => {
    mount(
      {
        ...detail([]),
        key: 'es:word:agua',
        levelCode: 'A1',
        data: {
          written: 'agua',
          gender: 'f',
          senses: [{ partsOfSpeech: ['noun'], meanings: ['water'] }],
        },
        sentences: [],
      },
      spanish,
    );
    await screen.findByRole('heading', { name: 'el agua' });
    screen.getByText('water');
    expect(screen.queryByRole('heading', { name: 'Kanji' })).toBeNull();
    expect(document.querySelector('ol')!.textContent).toBe('water (noun)');
  });

  it("shows a Japanese word's reading and each sense with its parts of speech", async () => {
    const body = detail([]);
    body.data = {
      ...body.data,
      senses: [
        { partsOfSpeech: ['n'], meanings: ['Japan'] },
        { partsOfSpeech: ['adj-no'], meanings: ['Japanese'] },
      ],
    };
    mount(body);
    await screen.findByRole('heading', { name: '日本' });
    expect(screen.getByText('にほん', { selector: 'span' }).getAttribute('lang')).toBe('ja');
    const senses = [...document.querySelectorAll('ol > li')].map((li) => li.textContent);
    expect(senses).toEqual(['Japan (n)', 'Japanese (adj-no)']);
  });

  it('shows a kana-section word without the lesson-only romaji (FR-141)', async () => {
    mount({ ...detail([]), levelCode: 'kana' });
    await screen.findByRole('heading', { name: '日本' });
    screen.getByText('にほん', { selector: 'span' });
    expect(document.body.textContent).not.toContain('nihon');
  });

  it('shows a message for an item that is not a word', async () => {
    mount({ ...detail([]), type: 'kanji', data: { character: '日' } });
    await screen.findByRole('alert');
    screen.getByText('This item is not a word.');
  });
});
