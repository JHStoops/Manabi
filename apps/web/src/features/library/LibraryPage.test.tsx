import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { CourseListEntry, PracticeModeEntry, User } from '@manabi/core';
import { japanese } from '@manabi/lang-ja';
import '../../i18n';
import { ActivePluginContext, ActivePluginProvider } from '../../state/plugins';
import { ApiContext, SessionProvider } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import LibraryPage from './LibraryPage';

// FR-241: the Kanji area appears only when the active course's plugin has character study.

beforeEach(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  Object.assign(globalThis, { speechSynthesis: undefined });
});

/** A device with a Japanese voice. */
function withVoice() {
  Object.assign(globalThis, {
    speechSynthesis: {
      getVoices: () => [{ lang: 'ja-JP' }],
      addEventListener() {},
      removeEventListener() {},
    },
  });
}

const user = {
  id: 1,
  role: 'learner',
  settings: learnerSettingsSchema.parse({ activeCourseId: 3 }),
} as User;

const course = (id: number, plugin: string) =>
  ({ id, plugin, enrolled: true, active: id === 3 }) as CourseListEntry;

/** The page a Start navigates to, shown as its URL and the state it carries. */
function Where() {
  const { pathname, search, state } = useLocation();
  return <p>{`${pathname}${search} from ${(state as { from: string }).from}`}</p>;
}

function mount(
  courses: CourseListEntry[],
  modes: PracticeModeEntry[] = [],
  path: { sections: unknown[] } = { sections: [] },
) {
  const api = {
    GET: jest.fn((url: string) =>
      Promise.resolve(
        url === '/api/v1/me'
          ? user
          : url === '/api/v1/courses/{id}/practice-modes'
            ? { modes }
            : url === '/api/v1/courses/{id}/path'
              ? path
              : { courses },
      ),
    ),
  } as unknown as ApiClient;
  render(
    <ApiContext.Provider value={api}>
      <SessionProvider>
        <ActivePluginProvider>
          <AppThemeProvider>
            <MemoryRouter>
              <Routes>
                <Route path="/" element={<LibraryPage />} />
                <Route path="/practice/:courseId/:modeId" element={<Where />} />
                <Route path="/listening/:courseId" element={<Where />} />
              </Routes>
            </MemoryRouter>
          </AppThemeProvider>
        </ActivePluginProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return api;
}

describe('LibraryPage', () => {
  it("shows the Kanji entry for the active course's Japanese plugin", async () => {
    mount([course(2, 'xx'), course(3, 'ja')]);
    // The first test also loads the plugin's code, which is slow on a busy machine.
    await screen.findByRole('link', { name: /^Kanji/ }, { timeout: 4000 });
    expect(screen.getByRole('link', { name: /^Kanji/ }).getAttribute('href')).toBe(
      '/library/kanji',
    );
    expect(screen.getByRole('link', { name: /^Grammar/ }).getAttribute('href')).toBe(
      '/library/grammar',
    );
    // FR-250: the lists entry, for every course.
    expect(screen.getByRole('link', { name: /^My lists/ }).getAttribute('href')).toBe(
      '/library/lists',
    );
    // FR-245: the topics entry.
    expect(screen.getByRole('link', { name: /^Study by topic/ }).getAttribute('href')).toBe(
      '/library/topics',
    );
    // FR-253: the stories entry, for every course.
    expect(screen.getByRole('link', { name: /^Stories/ }).getAttribute('href')).toBe(
      '/library/stories',
    );
    // FR-248: the component entry.
    expect(screen.getByRole('link', { name: /^Study by component/ }).getAttribute('href')).toBe(
      '/library/components',
    );
  });

  it('hides the Kanji entry for a course with an unknown plugin', async () => {
    mount([course(3, 'xx')]);
    await screen.findByRole('heading', { name: 'Library' });
    await act(() => Promise.resolve());
    expect(screen.queryByRole('link', { name: /^Kanji/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /^Study by component/ })).toBeNull();
    screen.getByRole('link', { name: /^Grammar/ });
    // FR-101: the vocabulary list is there for every course.
    expect(screen.getByRole('link', { name: /^Words/ }).getAttribute('href')).toBe(
      '/library/words',
    );
  });

  it('hides the Kanji entry when a stub plugin disables character study', () => {
    render(
      <ActivePluginContext.Provider
        value={{ ...japanese, features: { ...japanese.features, characterStudy: false } }}
      >
        <AppThemeProvider>
          <MemoryRouter>
            <LibraryPage />
          </MemoryRouter>
        </AppThemeProvider>
      </ActivePluginContext.Provider>,
    );
    screen.getByRole('heading', { name: 'Library' });
    expect(screen.queryByRole('link', { name: /^Kanji/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /^Study by component/ })).toBeNull();
    screen.getByRole('link', { name: /^Grammar/ });
    screen.getByRole('link', { name: /^Study by topic/ });
  });

  // FR-246: the plugin's practice modes, one entry each.
  const counters: PracticeModeEntry = {
    id: 'counters',
    title: 'Counters',
    description: 'Pick the right counter.',
    beyond: null,
    options: [],
  };

  it('lists one Practice entry per mode, linking to the mode for the active course', async () => {
    const api = mount(
      [course(3, 'ja')],
      [counters, { ...counters, id: 'dates', title: 'Dates', description: 'Say dates.' }],
    );
    await screen.findByRole('heading', { name: 'Practice' });
    const entries = screen.getAllByRole('link', { name: /^(Counters|Dates)/ });
    expect(entries.map((e) => e.getAttribute('href'))).toEqual([
      '/practice/3/counters',
      '/practice/3/dates',
    ]);
    expect(entries[0]!.textContent).toBe('CountersPick the right counter.');
    expect(api.GET).toHaveBeenCalledWith('/api/v1/courses/{id}/practice-modes', {
      params: { path: { id: '3' } },
    });
  });

  it('shows no Practice heading when the plugin has no modes and no listening exercises', async () => {
    mount([course(3, 'xx')], []);
    await screen.findByRole('heading', { name: 'Library' });
    await act(() => Promise.resolve());
    expect(screen.queryByRole('heading', { name: 'Practice' })).toBeNull();
  });

  // FR-249: a mode with options is a picker, not a link.
  const conjugation: PracticeModeEntry = {
    id: 'conjugation',
    title: 'Conjugation',
    description: 'Pick forms.',
    beyond: null,
    options: [
      { id: 'masu', label: 'Polite', learned: true, ticked: true },
      { id: 'te', label: 'Te-form', learned: false, ticked: false },
      { id: 'ta', label: 'Plain past', learned: true, ticked: true },
    ],
  };
  const box = (name: string) => screen.getByRole('checkbox', { name: new RegExp(`^${name}`) });

  it('ticks the learned options, marks the others, and starts with the ticked ones in order', async () => {
    mount([course(3, 'ja')], [counters, conjugation]);
    await screen.findByRole('group', { name: 'Choose what to practise' });
    // The plain mode stays a link.
    screen.getByRole('link', { name: /^Counters/ });
    expect(screen.queryByRole('link', { name: /^Conjugation/ })).toBeNull();
    expect(
      [box('Polite'), box('Te-form'), box('Plain past')].map(
        (b) => (b as HTMLInputElement).checked,
      ),
    ).toEqual([true, false, true]);
    expect(screen.getAllByText('(not learned yet)')).toHaveLength(1);
    expect(box('Te-form').closest('label')!.textContent).toContain('(not learned yet)');
    // An unlearned option may be ticked: nothing is locked.
    fireEvent.click(box('Te-form'));
    fireEvent.click(box('Polite'));
    // The listening picker's Start button comes after the modes'.
    fireEvent.click(screen.getAllByRole('button', { name: 'Start' })[0]!);
    expect((await screen.findByText(/^\/practice/)).textContent).toBe(
      '/practice/3/conjugation?options=te%2Cta from /',
    );
  });

  // FR-268: an option that is a choice and not something to learn (a country).
  it('does not mark an unticked option as not learned when nothing teaches it', async () => {
    const options = [
      { id: 'wide', label: 'Used widely', learned: true, ticked: true },
      { id: 'MX', label: 'Mexico', learned: true, ticked: false },
    ];
    mount([course(3, 'es')], [{ ...conjugation, options }]);
    await screen.findByRole('group', { name: 'Choose what to practise' });
    expect((box('Used widely') as HTMLInputElement).checked).toBe(true);
    expect((box('Mexico') as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByText('(not learned yet)')).toBeNull();
  });

  it('cannot start with nothing ticked', async () => {
    mount(
      [course(3, 'ja')],
      [
        {
          ...conjugation,
          options: conjugation.options.map((o) => ({ ...o, learned: false, ticked: false })),
        },
      ],
    );
    const startButton = (await screen.findAllByRole('button', { name: 'Start' }))[0]!;
    expect((startButton as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(box('Polite'));
    expect((startButton as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(box('Polite'));
    expect((startButton as HTMLButtonElement).disabled).toBe(true);
  });

  // FR-254, FR-135: listening practice, with a level picker.
  const section = (levelCode: string, states: string[]) => ({
    levelCode,
    units: [{ lessons: states.map((state) => ({ state })) }],
  });
  const levelsPath = {
    sections: [
      section('N5', ['completed', 'completed']),
      section('N4', ['completed', 'available']),
      section('N3', ['locked']),
    ],
  };
  const level = (name: string) => screen.getByRole('checkbox', { name }) as HTMLInputElement;

  it('shows the listening picker under Practice even with no modes, the current level ticked', async () => {
    withVoice();
    mount([course(3, 'ja')], [], levelsPath);
    await screen.findByRole('heading', { name: 'Practice' });
    await screen.findAllByRole('checkbox'); // the path has loaded
    expect(['N5', 'N4', 'N3'].map((l) => level(l).checked)).toEqual([false, true, false]);
  });

  it('starts listening on the ticked levels in path order, any level allowed, and not with none ticked', async () => {
    withVoice();
    mount([course(3, 'ja')], [], levelsPath);
    await screen.findAllByRole('checkbox'); // the path has loaded
    const startButton = screen.getByRole('button', { name: 'Start' }) as HTMLButtonElement;
    fireEvent.click(level('N4'));
    expect(startButton.disabled).toBe(true);
    fireEvent.click(level('N3'));
    fireEvent.click(level('N5'));
    expect(startButton.disabled).toBe(false);
    fireEvent.click(startButton);
    expect((await screen.findByText(/^\/listening/)).textContent).toBe(
      '/listening/3?levels=N5%2CN3 from /',
    );
  });

  it('ticks the last level when the whole path is done', async () => {
    withVoice();
    mount([course(3, 'ja')], [], {
      sections: [section('N5', ['completed']), section('N4', ['completed'])],
    });
    await screen.findAllByRole('checkbox'); // the path has loaded
    expect(['N5', 'N4'].map((l) => level(l).checked)).toEqual([false, true]);
  });

  it('shows listening practice with no device voice (server clips, FR-135), but not when the plugin makes no listening exercises', async () => {
    mount([course(3, 'ja')], [counters], levelsPath);
    await screen.findByRole('link', { name: /^Counters/ });
    expect(await screen.findByRole('button', { name: 'Start' })).toBeTruthy();
    cleanup();

    mount([course(3, 'xx')], [], levelsPath);
    await screen.findByRole('heading', { name: 'Library' });
    await act(() => Promise.resolve());
    expect(screen.queryByRole('heading', { name: 'Practice' })).toBeNull();
  });

  it('keeps the Library when the path fails to load', async () => {
    withVoice();
    const api = mount([course(3, 'ja')], [counters], levelsPath);
    (api.GET as jest.Mock).mockImplementation((url: string) =>
      url === '/api/v1/me'
        ? Promise.resolve(user)
        : url === '/api/v1/courses/{id}/practice-modes'
          ? Promise.resolve({ modes: [counters] })
          : url === '/api/v1/courses/{id}/path'
            ? Promise.reject(new Error('down'))
            : Promise.resolve({ courses: [course(3, 'ja')] }),
    );
    await screen.findByRole('link', { name: /^Kanji/ });
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});
