import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { DefineResult, Item, LearnerSettings, Tile, User } from '@manabi/core';
import { japanese } from '@manabi/lang-ja';
import { russian } from '@manabi/lang-ru';
import { ApiContext, SessionProvider } from '../../state/session';
import { ThemeProvider } from '@emotion/react';
import { sakuraLight } from '../../theme';
import '../../i18n';
import { AnnotatedText } from './AnnotatedText';

// FR-140: ruby furigana rendered or omitted per the learner's setting.

afterEach(cleanup);

const tiles: Tile[] = [
  { surface: '水', base: '水', reading: 'みず' },
  { surface: 'を', base: 'を', reading: 'を' },
  { surface: '飲む', base: '飲む', reading: 'のむ' },
];
const learned = ['ja:kanji:水'];

async function mount(
  settings: Partial<LearnerSettings>,
  plugin = japanese,
  shown = tiles,
  text?: string,
) {
  const user = { id: 1, settings: learnerSettingsSchema.parse(settings) } as User;
  const api = { GET: () => Promise.resolve(user) } as unknown as ApiClient;
  const { container } = render(
    <ApiContext.Provider value={api}>
      <ThemeProvider theme={sakuraLight}>
        <SessionProvider>
          <AnnotatedText plugin={plugin} tiles={shown} text={text} learnedKeys={learned} />
        </SessionProvider>
      </ThemeProvider>
    </ApiContext.Provider>,
  );
  // Let GET /me resolve so the learner's settings apply.
  await act(() => Promise.resolve());
  return container.querySelector(`[lang="${plugin.code}"]`)!;
}

const rubies = (el: Element) => [...el.querySelectorAll('ruby')].map((r) => r.innerHTML);

describe('AnnotatedText', () => {
  it('always: ruby over every kanji, okurigana outside it', async () => {
    const el = await mount({ readingAnnotations: 'always' });
    expect(rubies(el)).toEqual(['水<rt>みず</rt>', '飲<rt>の</rt>']);
    expect(el.textContent).toBe('水みずを飲のむ');
  });

  it('unlearned: ruby only over kanji not yet learned', async () => {
    const el = await mount({ readingAnnotations: 'unlearned' });
    expect(rubies(el)).toEqual(['飲<rt>の</rt>']);
  });

  it('never: plain text', async () => {
    const el = await mount({ readingAnnotations: 'never' });
    expect(el.querySelector('ruby')).toBeNull();
    expect(el.textContent).toBe('水を飲む');
  });

  it('omits ruby for a plugin without reading annotations (FR-241)', async () => {
    const el = await mount(
      { readingAnnotations: 'always' },
      { ...japanese, features: { ...japanese.features, readingAnnotations: false } },
    );
    expect(el.querySelector('ruby')).toBeNull();
  });

  it('draws a mark on its letter, as text and not above it (#564)', async () => {
    const el = await mount({}, russian, [
      { surface: 'Все', base: 'всё', reading: 'Всё' },
      { surface: 'города', base: 'город', reading: 'города́' },
    ]);
    expect(el.querySelector('ruby')).toBeNull();
    expect([...el.querySelectorAll('[role="button"]')].map((w) => w.textContent)).toEqual([
      'Всё',
      'города́',
    ]);
  });

  it('gaps adjacent words, not the first, without adding text (FR-093)', async () => {
    const t = (surface: string): Tile => ({ surface, base: surface, reading: surface });
    const ws = [t('どう'), t('した'), t('?')];
    for (const text of [undefined, 'どうした?']) {
      const el = await mount({ readingAnnotations: 'never' }, japanese, ws, text);
      const words = [...el.querySelectorAll('[role="button"]')];
      expect(words.map((w) => getComputedStyle(w).marginInlineStart)).toEqual([
        '',
        '0.2em',
        '0.2em',
      ]);
      expect(el.textContent).toBe('どうした?');
      expect(words[1]!.textContent).toBe('した');
      cleanup();
    }
  });

  it('puts no gap after a space in the text', async () => {
    const t = (surface: string): Tile => ({ surface, base: surface, reading: surface });
    const el = await mount({}, japanese, [t('hola'), t('amigo')], 'hola amigo');
    const words = [...el.querySelectorAll('[role="button"]')];
    expect(words.map((w) => getComputedStyle(w).marginInlineStart)).toEqual(['', '']);
    expect(el.textContent).toBe('hola amigo');
  });

  it('applies the large text size', async () => {
    const large = getComputedStyle(await mount({ targetTextSize: 'large' })).fontSize;
    cleanup();
    expect(large).toBe('1.25em');
    expect(getComputedStyle(await mount({})).fontSize).toBe('1em');
  });
});

// FR-140 (#403): without a `learnedKeys` prop the text loads the learner's learned kanji.
describe('AnnotatedText learned items', () => {
  function mountLoaded(settings: object, learnedGet: () => Promise<unknown>) {
    const user = { id: 1, settings: learnerSettingsSchema.parse(settings) } as User;
    const get = jest.fn((url: string) =>
      url === '/api/v1/me' ? Promise.resolve(user) : learnedGet(),
    );
    const api = { GET: get } as unknown as ApiClient;
    const view = render(
      <ApiContext.Provider value={api}>
        <ThemeProvider theme={sakuraLight}>
          <SessionProvider>
            <AnnotatedText plugin={japanese} tiles={tiles} />
            <AnnotatedText plugin={japanese} tiles={tiles} />
          </SessionProvider>
        </ThemeProvider>
      </ApiContext.Provider>,
    );
    return { get, view };
  }
  const learnedCalls = (get: jest.Mock) =>
    get.mock.calls.filter(([url]) => url === '/api/v1/items/learned');

  it('hides learned readings, loading the items once for every text', async () => {
    const { get, view } = mountLoaded({ readingAnnotations: 'unlearned', activeCourseId: 7 }, () =>
      Promise.resolve({ keys: learned }),
    );
    await act(() => Promise.resolve());
    await act(() => Promise.resolve());
    expect(learnedCalls(get)).toHaveLength(1);
    expect(learnedCalls(get)[0]![1]).toEqual({ params: { query: { courseId: 7 } } });
    expect([...view.container.querySelectorAll('ruby')].map((r) => r.innerHTML)).toEqual([
      '飲<rt>の</rt>',
      '飲<rt>の</rt>',
    ]);
  });

  it('asks nothing in other modes or without an active course', async () => {
    const always = mountLoaded({ readingAnnotations: 'always', activeCourseId: 7 }, () =>
      Promise.resolve({ keys: [] }),
    );
    await act(() => Promise.resolve());
    expect(learnedCalls(always.get)).toHaveLength(0);
    cleanup();
    const none = mountLoaded({ readingAnnotations: 'unlearned' }, () =>
      Promise.resolve({ keys: [] }),
    );
    await act(() => Promise.resolve());
    expect(learnedCalls(none.get)).toHaveLength(0);
  });

  it('shows every reading when the load fails, and tries again on the next mount', async () => {
    const failing = mountLoaded({ readingAnnotations: 'unlearned', activeCourseId: 8 }, () =>
      Promise.reject(new Error('down')),
    );
    await act(() => Promise.resolve());
    await act(() => Promise.resolve());
    expect(failing.view.container.querySelectorAll('ruby')).toHaveLength(4);
    cleanup();
    const retry = mountLoaded({ readingAnnotations: 'unlearned', activeCourseId: 8 }, () =>
      Promise.resolve({ keys: learned }),
    );
    await act(() => Promise.resolve());
    await act(() => Promise.resolve());
    expect(learnedCalls(retry.get)).toHaveLength(1);
  });

  it('loads again after the minute is up', async () => {
    const now = jest.spyOn(Date, 'now');
    now.mockReturnValue(1_000_000);
    const first = mountLoaded({ readingAnnotations: 'unlearned', activeCourseId: 9 }, () =>
      Promise.resolve({ keys: [] }),
    );
    await act(() => Promise.resolve());
    cleanup();
    now.mockReturnValue(1_000_000 + 61_000);
    const second = mountLoaded({ readingAnnotations: 'unlearned', activeCourseId: 9 }, () =>
      Promise.resolve({ keys: [] }),
    );
    await act(() => Promise.resolve());
    expect(learnedCalls(first.get)).toHaveLength(1);
    expect(learnedCalls(second.get)).toHaveLength(1);
    now.mockRestore();
  });
});

// FR-093 (#76): every word is tappable and opens a card; a phrase's card comes first.
describe('AnnotatedText word cards', () => {
  const word = (id: number, written: string, reading: string, meaning: string) =>
    ({
      id,
      key: `ja:word:${written}:${reading}`,
      type: 'word',
      levelCode: 'N5',
      data: { written, reading, senses: [{ partsOfSpeech: [], meanings: [meaning] }] },
      overrides: {},
    }) as unknown as Item;
  const water = word(1, '水', 'みず', 'water');
  const phraseTiles: Tile[] = [
    { surface: '水', base: '水', reading: 'みず', itemId: 1 },
    { surface: 'お願い', base: 'お願い', reading: 'おねがい' },
    { surface: 'し', base: 'する', reading: 'し' },
    { surface: 'ます', base: 'ます', reading: 'ます' },
  ];
  const result: DefineResult = {
    tiles: [water, word(2, 'お願い', 'おねがい', 'request'), null, null],
    phrases: [{ start: 1, end: 4, item: word(3, 'お願いします', 'おねがいします', 'please') }],
  };

  function mountTappable(text: Tile[], texts: Tile[][] = [text], stored?: string) {
    const post = jest.fn(() => Promise.resolve(result));
    const user = { id: 1, settings: learnerSettingsSchema.parse({}) } as User;
    const api = { GET: () => Promise.resolve(user), POST: post } as unknown as ApiClient;
    const tree = (shown: Tile[][]) => (
      <ApiContext.Provider value={api}>
        <ThemeProvider theme={sakuraLight}>
          <SessionProvider>
            <MemoryRouter>
              {shown.map((tiles, i) => (
                <AnnotatedText
                  key={i}
                  plugin={japanese}
                  tiles={tiles}
                  text={stored}
                  learnedKeys={[]}
                />
              ))}
            </MemoryRouter>
          </SessionProvider>
        </ThemeProvider>
      </ApiContext.Provider>
    );
    const view = render(tree(texts));
    return { post, show: (shown: Tile[][]) => view.rerender(tree(shown)) };
  }
  const card = () => screen.findByRole('dialog', { name: 'Word card' });

  it('opens a word card on tap, looking the text up once', async () => {
    const { post } = mountTappable(phraseTiles);
    // The lookup is cached per signed-in user: let GET /me resolve first.
    await act(() => Promise.resolve());
    fireEvent.click(screen.getByText('水'));
    const shown = await card();
    expect(shown.textContent).toContain('みず');
    expect(shown.textContent).toContain('water');
    expect(screen.getByRole('link', { name: 'Open in library' }).getAttribute('href')).toBe(
      `/library/words/${encodeURIComponent('ja:word:水:みず')}`,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close word card' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByText('水'));
    await card();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith('/api/v1/define', {
      body: { plugin: 'ja', tiles: phraseTiles },
    });
  });

  it('places the card by the tapped word, in the viewport', async () => {
    mountTappable(phraseTiles);
    await act(() => Promise.resolve());
    window.innerHeight = 800;
    Object.defineProperty(document.documentElement, 'clientWidth', {
      value: 1000,
      configurable: true,
    });
    jest
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ left: 40, top: 100, bottom: 120 } as DOMRect);
    try {
      fireEvent.click(screen.getByText('水'));
      const shown = await card();
      // bottom 120 + gap 8
      expect(shown.style.top).toBe('128px');
      expect(shown.style.left).toBe('40px');
    } finally {
      jest.restoreAllMocks();
    }
  });

  it('opens with Enter or Space, and Escape closes it back to the word', async () => {
    mountTappable(phraseTiles.slice(0, 1).map((t) => ({ ...t, surface: '水', reading: '水' })));
    const tile = screen.getByRole('button', { name: '水' });
    fireEvent.keyDown(tile, { key: 'Enter' });
    fireEvent.keyDown(await card(), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(tile);
    fireEvent.keyDown(tile, { key: ' ' });
    expect(await card()).toBeTruthy();
  });

  it("opens a phrase's card from any of its words, which then offers its words", async () => {
    mountTappable(phraseTiles);
    fireEvent.click(screen.getByText('ます'));
    const shown = await card();
    expect(shown.textContent).toContain('お願いします');
    expect(shown.textContent).toContain('please');
    fireEvent.click(within(shown).getByRole('button', { name: 'し' }));
    // A word with no item: its base form and reading.
    expect((await card()).textContent).toContain('する');
    expect(screen.getByRole('dialog').textContent).toContain('Not in the dictionary yet.');
  });

  it("keeps the stored text's punctuation around its words (with furigana)", () => {
    mountTappable(phraseTiles, undefined, '水、お願いします。');
    expect(document.querySelector('[lang="ja"]')!.textContent).toBe('水みず、お願ねがいします。');
    expect(screen.getAllByRole('button')).toHaveLength(4);
  });

  it('keeps one card open at a time', async () => {
    mountTappable(phraseTiles, [phraseTiles.slice(0, 1), phraseTiles.slice(1)]);
    fireEvent.click(screen.getByText('水'));
    await card();
    fireEvent.click(screen.getByText('ます'));
    await screen.findByText('please');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  it('closes the card when the same place shows another text', async () => {
    const { show } = mountTappable(phraseTiles);
    fireEvent.click(screen.getByText('水'));
    await card();
    show([[{ surface: '火', base: '火', reading: 'ひ' }]]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
