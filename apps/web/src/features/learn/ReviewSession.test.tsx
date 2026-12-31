import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import { TEST_EXERCISE_TYPE } from '@manabi/core/src/testExerciseType';
import type * as TestType from '@manabi/core/src/testExerciseType';
import type * as LangJa from '@manabi/lang-ja';
import '../../i18n';
import type { ReactNode } from 'react';
import { ApiContext, SessionProvider, useSession } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import { registerExerciseRenderer } from '../exercises/registry';
import '../exercises/renderers';
import LessonPlayerPage from './LessonPlayerPage';

// FR-046, FR-114: the review session in the shared player.

jest.mock('@manabi/lang-ja', () => {
  const actual = jest.requireActual<typeof LangJa>('@manabi/lang-ja');
  const { testPlugin } = jest.requireActual<typeof TestType>('@manabi/core/src/testExerciseType');
  return { japanese: { ...actual.japanese, checkAnswer: testPlugin.checkAnswer } };
});

registerExerciseRenderer(TEST_EXERCISE_TYPE, () => import('../exercises/TestEchoRenderer'));

beforeEach(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

const exercise = (n: number) => ({
  type: TEST_EXERCISE_TYPE,
  payload: { prompt: `Type a${n}`, answer: `a${n}` },
  itemId: n,
  facet: 'meaning',
  plugin: 'ja',
  correct: null,
  retry: false,
});
const session = {
  id: 5,
  expiresAt: '2026-11-27T00:00:00.000Z',
  exercises: [exercise(1), exercise(2)],
};

/** Like the app, mounts the player only once the learner's settings are loaded. */
function SignedIn({ children }: { children: ReactNode }) {
  return useSession().status === 'signedIn' ? <>{children}</> : null;
}

function show(answers: jest.Mock, started: object = session, settings: object = {}) {
  const post = jest.fn((path: string, opts: { body: { index: number } }) =>
    path === '/api/v1/reviews/sessions' ? Promise.resolve(started) : answers(opts.body),
  );
  const api = { POST: post, GET: jest.fn(() => Promise.resolve({ settings })) };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <AppThemeProvider>
        <SessionProvider>
          <SignedIn>
            <MemoryRouter initialEntries={['/review/session']}>
              <Routes>
                <Route path="/review/session" element={<LessonPlayerPage mode="review" />} />
                <Route path="/review" element={<h1>Review tab</h1>} />
              </Routes>
            </MemoryRouter>
          </SignedIn>
        </SessionProvider>
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
  return post;
}

const button = (name: string) => screen.getByRole('button', { name });
/** Continue once the server has the answer (it waits for the save). */
async function continueSaved() {
  await waitFor(() => expect(button('Continue').getAttribute('aria-disabled')).toBe('false'));
  fireEvent.click(button('Continue'));
}
async function answer(text: string) {
  fireEvent.change(await screen.findByRole('textbox'), { target: { value: text } });
  fireEvent.click(button('Check'));
}

describe('review session', () => {
  // #639, FR-114
  it.each([
    [{ activeCourseId: 4 }, '4'],
    [{ activeCourseId: null }, undefined],
  ])('starts the session for the active course %p', async (settings, courseId) => {
    const post = show(jest.fn(), session, settings);
    await screen.findByRole('button', { name: 'Start' });
    expect(post).toHaveBeenCalledWith('/api/v1/reviews/sessions', {
      params: { query: { courseId } },
      body: {},
    });
  });

  it('saves a listening exercise as skipped when the device has no voice (FR-135, #68)', async () => {
    const answers = jest.fn().mockResolvedValue({
      correct: true,
      stage: 2,
      xpEarned: 1,
      retryIndex: null,
      achievements: [],
    });
    const listening = { ...exercise(1), type: 'dictation', facet: 'listening', payload: {} };
    const post = show(answers, { ...session, exercises: [listening, exercise(1)] });
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect(await screen.findByLabelText('Type a1')).toBeTruthy();
    expect(answers).toHaveBeenCalledWith({ index: 0, skipped: true });
    expect(post).toHaveBeenCalledWith(
      '/api/v1/review-sessions/{id}/answers',
      expect.objectContaining({ idempotencyKey: 'review-session-5-0' }),
    );
    await answer('a1');
    expect(await screen.findByRole('button', { name: 'Continue' })).toBeTruthy();
    expect(answers).toHaveBeenLastCalledWith({ index: 1, response: { attempts: ['a1'] } });
  });

  it('shows the error and Retry when the last exercise skip fails to save (#390)', async () => {
    const saved = { correct: true, stage: 2, xpEarned: 1, retryIndex: null, achievements: [] };
    const answers = jest
      .fn()
      .mockResolvedValueOnce(saved)
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValue(saved);
    const payload = {
      prompt: 'Type what you hear',
      audio: { text: '水', reading: 'みず' },
      accept: [],
    };
    const listening = { ...exercise(2), type: 'dictation', facet: 'listening', payload };
    show(answers, { ...session, exercises: [exercise(1), listening] });
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await answer('a1');
    await continueSaved();
    expect((await screen.findByRole('alert')).textContent).toMatch(/Cannot reach the server/);
    expect(screen.queryByText('Review complete')).toBeNull();
    fireEvent.click(button('Try again'));
    expect(await screen.findByText('Review complete')).toBeTruthy();
    expect(answers).toHaveBeenLastCalledWith({ index: 1, skipped: true });
    expect(answers).toHaveBeenCalledTimes(3);
  });

  it('gives a second try, saves the answer once and plays the server-queued retry', async () => {
    const answers = jest
      .fn()
      .mockResolvedValueOnce({
        correct: false,
        stage: null,
        xpEarned: 0,
        retryIndex: 2,
        achievements: [],
      })
      .mockResolvedValue({
        correct: true,
        stage: 2,
        xpEarned: 1,
        retryIndex: null,
        achievements: [],
      });
    const post = show(answers);
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));

    await answer('x');
    expect(screen.getByRole('status').textContent).toContain('Not quite, try once more.');
    expect(answers).not.toHaveBeenCalled(); // the first wrong answer is not final
    await answer('y');
    expect(screen.getByRole('status').textContent).toContain('Not quite. The answer is');
    expect(await screen.findByRole('button', { name: 'Continue' })).toBeTruthy();
    expect(answers).toHaveBeenCalledTimes(1);
    expect(answers.mock.calls[0]![0]).toMatchObject({
      index: 0,
      response: { attempts: ['x', 'y'] },
    });
    expect(post).toHaveBeenCalledWith(
      '/api/v1/review-sessions/{id}/answers',
      expect.objectContaining({ params: { path: { id: '5' } } }),
    );

    await continueSaved();
    await answer('a2');
    await continueSaved();
    await answer('a1'); // the retry of the first exercise, as a new index
    await continueSaved();
    expect(answers.mock.calls[2]![0]).toMatchObject({ index: 2 });
    expect(await screen.findByRole('heading', { name: 'Review complete' })).toBeTruthy();
    expect(screen.getByText('Accuracy 50%')).toBeTruthy();
    expect(screen.getByText('+2 XP')).toBeTruthy();
  });

  // #369, FR-052: the server applied the answer but its response was lost.
  it('retries a save whose response was lost with the same idempotency key, then moves on', async () => {
    const saved = { correct: true, stage: 2, xpEarned: 1, retryIndex: null, achievements: [] };
    const answers = jest
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValue(saved);
    const post = show(answers);
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await answer('a1');
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await continueSaved();
    expect(await screen.findByLabelText('Type a2')).toBeTruthy();
    const keys = post.mock.calls
      .filter(([path]) => path === '/api/v1/review-sessions/{id}/answers')
      .map(([, opts]) => (opts as { idempotencyKey?: string }).idempotencyKey);
    expect(keys).toEqual(['review-session-5-0', 'review-session-5-0']);
    expect(answers).toHaveBeenCalledTimes(2);
  });

  it('can be stopped early; answers already given are kept by the server', async () => {
    const answers = jest.fn().mockResolvedValue({
      correct: true,
      stage: null,
      xpEarned: 0,
      retryIndex: null,
      achievements: [],
    });
    show(answers);
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await answer('a1');
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('link', { name: 'Leave lesson' }));
    expect(await screen.findByRole('heading', { name: 'Review tab' })).toBeTruthy();
    expect(answers).toHaveBeenCalledTimes(1);
  });

  it('skips exercises a resumed session already has answers for', async () => {
    const resumed = { ...session, exercises: [{ ...exercise(1), correct: true }, exercise(2)] };
    const answers = jest.fn().mockResolvedValue({
      correct: true,
      stage: null,
      xpEarned: 0,
      retryIndex: null,
      achievements: [],
    });
    show(answers, resumed);
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await answer('a2');
    await screen.findByRole('button', { name: 'Continue' });
    expect(answers.mock.calls[0]![0]).toMatchObject({ index: 1 });
  });
});
