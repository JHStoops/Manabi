import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { StoryDetail, User } from '@manabi/core';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ApiContext, SessionProvider } from '../../state/session';
import StoryPage from './StoryPage';

// FR-253, FR-093, FR-130: the reader. Layout widths are CSS that jsdom does not lay out; the page
// renders under both themes in the first test.

const KEY = 'ja-en:story:water';
const played: { src: string; playbackRate: number }[] = [];

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  Object.assign(globalThis, {
    Audio: function (
      this: { src: string; playbackRate: number; play: () => Promise<void>; pause(): void },
      src: string,
    ) {
      this.src = src;
      this.playbackRate = 1;
      this.pause = () => {};
      this.play = () => {
        played.push({ src: this.src, playbackRate: this.playbackRate });
        return Promise.resolve();
      };
    },
  });
});
beforeEach(() => {
  played.length = 0;
});
afterEach(cleanup);

const sentence = (id: number, text: string, translation: string, surface: string) => ({
  id,
  text,
  translation,
  tiles: [{ surface, base: surface, reading: surface }],
});

const detail = (extra: Partial<StoryDetail> = {}): StoryDetail => ({
  key: KEY,
  courseId: 3,
  title: 'Water',
  icon: '💧',
  levelCode: 'N5',
  beyond: null,
  sentenceCount: 3,
  position: 0,
  questionCount: 2,
  credit: { source: 'Manabi', licence: 'CC0' },
  plugin: 'ja',
  paragraphs: [
    [sentence(11, 'ひとつ', 'First.', 'ひとつ'), sentence(12, 'ふたつ', 'Second.', 'ふたつ')],
    [sentence(13, 'みっつ', 'Third.', 'みっつ')],
  ],
  learnedItems: [],
  ...extra,
});

function mount(story: StoryDetail | Promise<never>, colorMode: 'light' | 'dark' = 'light') {
  const me = {
    id: 1,
    role: 'learner',
    settings: learnerSettingsSchema.parse({ colorMode }),
  } as User;
  const api = {
    GET: jest.fn((url: string) =>
      url === '/api/v1/me'
        ? Promise.resolve(me)
        : story instanceof Promise
          ? story
          : Promise.resolve(story),
    ),
    PUT: jest.fn(() => Promise.resolve({ position: 1 })),
    POST: jest.fn(() =>
      Promise.resolve({
        tiles: [
          {
            id: 1,
            key: 'ja:word:ひとつ:ひとつ',
            type: 'word',
            levelCode: 'N5',
            data: {
              written: 'ひとつ',
              reading: 'ひとつ',
              senses: [{ partsOfSpeech: [], meanings: ['one thing'] }],
            },
            overrides: {},
          },
        ],
        phrases: [],
      }),
    ),
  };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <SessionProvider>
        <AppThemeProvider>
          <MemoryRouter initialEntries={[`/library/stories/${encodeURIComponent(KEY)}`]}>
            <Routes>
              <Route path="/library/stories/:key" element={<StoryPage />} />
              <Route path="/library/stories" element={<p>list</p>} />
            </Routes>
          </MemoryRouter>
        </AppThemeProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return api;
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const progress = (position: number) => [
  '/api/v1/stories/{key}/progress',
  { params: { path: { key: KEY } }, body: { position } },
];

describe('StoryPage', () => {
  it.each(['light', 'dark'] as const)(
    'reads one sentence at a time with Back and Next, saving the position on Next (%s)',
    async (mode) => {
      const api = mount(detail(), mode);
      await screen.findByRole('heading', { name: /Water/ });
      expect(api.GET).toHaveBeenCalledWith('/api/v1/stories/{key}', {
        params: { path: { key: KEY } },
      });
      screen.getByText('Sentence 1 of 3');
      expect(screen.getByRole('button', { name: 'ひとつ' })).toBeTruthy();
      expect((button('Back') as HTMLButtonElement).disabled).toBe(true);
      expect(button('One sentence at a time').getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByRole('link', { name: 'Stories' }).getAttribute('href')).toBe(
        '/library/stories',
      );

      fireEvent.click(button('Next'));
      screen.getByText('Sentence 2 of 3');
      expect(api.PUT).toHaveBeenLastCalledWith(...progress(1));
      fireEvent.click(button('Next'));
      screen.getByText('Sentence 3 of 3');
      expect(api.PUT).toHaveBeenLastCalledWith(...progress(2));
      // The last sentence has Done reading instead of Next.
      expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
      fireEvent.click(button('Back'));
      screen.getByText('Sentence 2 of 3');
      expect(api.PUT).toHaveBeenCalledTimes(2); // Back saves nothing
    },
  );

  it('moves focus to the position line on Back and Next, not on first render', async () => {
    mount(detail());
    const line = await screen.findByText('Sentence 1 of 3');
    expect(document.activeElement).toBe(document.body);
    fireEvent.click(button('Next'));
    expect(document.activeElement).toBe(screen.getByText('Sentence 2 of 3'));
    button('Next').focus();
    fireEvent.click(button('Back'));
    expect(document.activeElement).toBe(screen.getByText('Sentence 1 of 3'));
    expect(line.tagName).toBe('P');
  });

  it('moves focus to the title on Done reading', async () => {
    mount(detail({ position: 2 }));
    await screen.findByText('Sentence 3 of 3');
    fireEvent.click(button('Done reading'));
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: /Water/ }));
  });

  it('opens at the saved position, and a finished story at its start', async () => {
    mount(detail({ position: 2 }));
    await screen.findByText('Sentence 3 of 3');
    cleanup();
    mount(detail({ position: 3 }));
    await screen.findByText('Sentence 1 of 3');
  });

  it('saves the whole story on Done reading and then offers the questions', async () => {
    const api = mount(detail({ position: 2 }));
    await screen.findByText('Sentence 3 of 3');
    expect(screen.queryByRole('link', { name: 'Answer questions' })).toBeNull();
    fireEvent.click(button('Done reading'));
    expect(api.PUT).toHaveBeenCalledWith(...progress(3));
    const link = screen.getByRole('link', { name: 'Answer questions' });
    expect(link.getAttribute('href')).toBe(`/story/${encodeURIComponent(KEY)}`);
    expect(screen.queryByRole('button', { name: 'Done reading' })).toBeNull();
  });

  it('offers the questions on a story read before, and none when it has no questions', async () => {
    mount(detail({ position: 3 }));
    await screen.findByRole('link', { name: 'Answer questions' });
    cleanup();
    mount(detail({ position: 3, questionCount: 0 }));
    await screen.findByText('Sentence 1 of 3');
    expect(screen.queryByRole('link', { name: 'Answer questions' })).toBeNull();
  });

  it('shows the whole story in paragraphs, and Done reading saves it', async () => {
    const api = mount(detail());
    await screen.findByText('Sentence 1 of 3');
    fireEvent.click(button('Whole story'));
    expect(button('Whole story').getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByText('Sentence 1 of 3')).toBeNull();
    for (const word of ['ひとつ', 'ふたつ', 'みっつ']) screen.getByRole('button', { name: word });
    expect(document.querySelectorAll('section')).toHaveLength(2);
    fireEvent.click(button('Done reading'));
    expect(api.PUT).toHaveBeenCalledWith(...progress(3));
    expect(screen.queryByRole('button', { name: 'Done reading' })).toBeNull();
    screen.getByRole('link', { name: 'Answer questions' });
    fireEvent.click(button('One sentence at a time'));
    screen.getByText('Sentence 1 of 3');
  });

  it('reveals the translation on demand, announcing it through aria-expanded', async () => {
    mount(detail());
    await screen.findByText('Sentence 1 of 3');
    const toggle = button('Show translation');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    const translation = document.getElementById(toggle.getAttribute('aria-controls')!)!;
    expect(translation.hidden).toBe(true);
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(translation.hidden).toBe(false);
    expect(translation.textContent).toBe('First.');
    fireEvent.click(toggle);
    expect(translation.hidden).toBe(true);
    // The next sentence starts with its translation closed.
    fireEvent.click(toggle);
    fireEvent.click(button('Next'));
    expect(button('Show translation').getAttribute('aria-expanded')).toBe('false');
  });

  it('opens the word card when a word is tapped, and looks it up', async () => {
    const api = mount(detail());
    await screen.findByText('Sentence 1 of 3');
    await act(() => Promise.resolve()); // GET /me resolves, so the lookup has a user
    fireEvent.click(screen.getByRole('button', { name: 'ひとつ' }));
    const card = await screen.findByRole('dialog', { name: 'Word card' });
    expect(card.textContent).toContain('one thing');
    expect(api.POST).toHaveBeenCalledWith('/api/v1/define', {
      body: { plugin: 'ja', tiles: detail().paragraphs[0]![0]!.tiles },
    });
  });

  it("plays the sentence's clip at normal and slow speed (FR-130)", async () => {
    mount(detail());
    await screen.findByText('Sentence 1 of 3');
    fireEvent.click(button('Play example'));
    await waitFor(() => expect(played).toHaveLength(1));
    fireEvent.click(button('Play example slowly'));
    await waitFor(() => expect(played).toHaveLength(2));
    expect(played).toEqual([
      { src: '/api/v1/media/audio/sentence/11', playbackRate: 1 },
      { src: '/api/v1/media/audio/sentence/11', playbackRate: 0.5 },
    ]);
  });

  it('notes a story beyond the path until dismissed, and offers no lock', async () => {
    mount(detail({ beyond: { levelCode: 'N4', unitTitle: 'Travel' } }));
    const note = await screen.findByRole('note');
    expect(note.textContent).toContain('recommended from N4, Travel');
    fireEvent.click(within(note).getByRole('button', { name: 'Got it' }));
    expect(screen.queryByRole('note')).toBeNull();
    // Reading was never blocked.
    fireEvent.click(button('Next'));
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('shows no note for a story on the path', async () => {
    mount(detail());
    await screen.findByText('Sentence 1 of 3');
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('keeps reading when saving the position fails', async () => {
    const api = mount(detail());
    await screen.findByText('Sentence 1 of 3');
    api.PUT.mockReturnValueOnce(Promise.reject(new Error('offline')));
    fireEvent.click(button('Next'));
    screen.getByText('Sentence 2 of 3');
  });

  it('shows the API problem, and a course plugin that is not available', async () => {
    mount(
      Promise.reject({ error: { code: 'not_found', message: 'Story not found', details: null } }),
    );
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
    cleanup();
    mount(detail({ plugin: 'xx' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Your course could not be loaded. Check your connection and reload the page.',
    );
  });
});
