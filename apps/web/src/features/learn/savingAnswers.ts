import type { Dispatch } from 'react';
import { useEffect, useRef, useState } from 'react';
import type {
  ExerciseResponse,
  ReviewExercise,
  ReviewSession,
  UnlockedAchievement,
} from '@manabi/core';
import { useCelebrate } from '../../state/celebrations';
import { useApi } from '../../state/session';
import { isTestOut, savedAnswers } from './lessonPlayer';
import type { PlayerAction, PlayerSession, PlayerState } from './lessonPlayer';

/**
 * FR-260, FR-262 (#456, #477): each answer is kept on the server as soon as it is final, so a
 * refresh loses none. A save that fails is sent again with the next answer; completion sends every
 * answer anyway, so a failure never stops the learner. Nothing is kept without a session (a
 * review saves its answers itself) or for a preview, which has no id.
 */
export function useKeptAnswers(session: PlayerSession | null, responses: PlayerState['responses']) {
  const api = useApi();
  const kept = useRef(new Set<string>());
  useEffect(() => {
    if (!session || !('id' in session)) return;
    const already = savedAnswers(session);
    const path = isTestOut(session)
      ? '/api/v1/test-out-sessions/{id}/answers/{index}'
      : '/api/v1/lesson-sessions/{id}/answers/{index}';
    responses.forEach((body, index) => {
      // The session is in the key: a lesson's next round plays in the same page (FR-257).
      const key = `${session.id}/${index}`;
      if (!body || already[index] || kept.current.has(key)) return;
      kept.current.add(key);
      api
        .PUT(path, { params: { path: { id: String(session.id), index } }, body })
        .catch(() => kept.current.delete(key));
    });
  }, [api, session, responses]);
}

/** FR-052, #369: one key per review exercise, so a retried save is applied once. */
const reviewAnswerKey = (sessionId: number, index: number) =>
  `review-session-${sessionId}-${index}`;

/**
 * FR-114, FR-117: saves a review's answers, each as soon as it is final; the server grades it again
 * and says whether the exercise comes back at the end. Does nothing unless `review`.
 */
export function useReviewAnswers(
  review: boolean,
  state: PlayerState,
  exercise: ReviewExercise | undefined,
  dispatch: Dispatch<PlayerAction>,
) {
  const api = useApi();
  const celebrate = useCelebrate();
  const { phase, session, responses, step } = state;
  const exerciseIndex = state.queue[0];

  const [tally, setTally] = useState({ first: 0, right: 0, xp: 0 });
  const [savedAt, setSavedAt] = useState(-1); // the step whose answer the server has
  const [saveTry, setSaveTry] = useState(0);
  // The ref keeps StrictMode from posting twice.
  const savedStep = useRef<string | null>(null);

  // FR-165: a review's unlocks wait for the end of the session (or leaving it), so a celebration
  // never interrupts answering.
  const unlocks = useRef<UnlockedAchievement[]>([]);
  const over = review && (phase === 'completing' || phase === 'results');
  useEffect(() => {
    const flush = () => {
      celebrate(unlocks.current);
      unlocks.current = [];
    };
    if (over) flush();
    return flush;
  }, [over, celebrate]);

  // FR-134, FR-135: a skipped review exercise is saved as a skip, so the item moves on its other
  // facets (owner decision on #68). Skips are saved in order, and answer saves wait for them, so
  // the server sees a word's listening skip before its other answers settle the word. A failed
  // skip is sent again on the next change (an answer, or Retry).
  const postedSkips = useRef(new Set<number>());
  const skipsSaved = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    if (!review || !session || !('id' in session)) return;
    responses.forEach((response, index) => {
      if (!response || !('skipped' in response) || postedSkips.current.has(index)) return;
      postedSkips.current.add(index);
      const post = skipsSaved.current
        .catch(() => undefined)
        .then(() =>
          api.POST('/api/v1/review-sessions/{id}/answers', {
            params: { path: { id: String(session.id) } },
            body: { index, skipped: true },
            idempotencyKey: reviewAnswerKey(session.id, index),
          }),
        );
      skipsSaved.current = post;
      post.catch((err: unknown) => {
        postedSkips.current.delete(index);
        dispatch({ type: 'failed', error: err });
      });
    });
  }, [api, review, session, responses, saveTry]);

  useEffect(() => {
    if (!review || phase !== 'feedback' || !session || !exercise || exerciseIndex === undefined)
      return;
    const key = `${step}:${saveTry}`;
    if (savedStep.current === key) return;
    savedStep.current = key;
    skipsSaved.current
      .then(() =>
        api.POST('/api/v1/review-sessions/{id}/answers', {
          params: { path: { id: String((session as ReviewSession).id) } },
          body: { index: exerciseIndex, response: responses[exerciseIndex] as ExerciseResponse },
          // #369: "Try again" after a lost response gets the saved result back, not a 409.
          idempotencyKey: reviewAnswerKey((session as ReviewSession).id, exerciseIndex),
        }),
      )
      .then(
        (result) => {
          setSavedAt(step);
          unlocks.current.push(...result.achievements);
          const retry = 'retry' in exercise && exercise.retry;
          setTally((t) => ({
            first: t.first + (retry ? 0 : 1),
            right: t.right + (!retry && result.correct ? 1 : 0),
            xp: t.xp + result.xpEarned,
          }));
          if (result.retryIndex !== null) {
            dispatch({
              type: 'retryQueued',
              exercise: { ...exercise, correct: null, retry: true },
            });
          }
        },
        (err: unknown) => {
          dispatch({ type: 'failed', error: err });
        },
      );
  }, [api, review, phase, step, saveTry]);

  return {
    /** What the session came to so far, first answers only. */
    tally,
    /** The answer on the screen is not saved yet. */
    waiting: savedAt !== step,
    /** Sends what failed again. */
    retry: () => {
      savedStep.current = null;
      setSaveTry((n) => n + 1);
      dispatch({ type: 'failed', error: null });
    },
  };
}
