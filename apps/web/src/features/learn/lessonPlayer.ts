import { DRAWING_EXERCISE_TYPES, LISTENING_EXERCISE_TYPES } from '@manabi/core';
import type {
  CharacterPracticeCompletion,
  CharacterPracticeSession,
  ComponentCompletion,
  ComponentSession,
  ListeningCompletion,
  ListeningSession,
  CompletionResponse,
  DrillCompletion,
  DrillSession,
  GradeResult,
  LessonCompletion,
  LessonPreview,
  LessonSession,
  PracticeModeCompletion,
  PracticeModeSession,
  ReviewExercise,
  ReviewSession,
  StudyListCompletion,
  StorySession,
  StoryCompletion,
  StudyListSession,
  TestOutCompletion,
  TestOutSession,
  SectionTestOutCompletion,
  SectionTestOutSession,
  TopicCompletion,
  TopicSession,
  UnitChallengeCompletion,
  UnitChallengeSession,
} from '@manabi/core';

/**
 * FR-024, FR-259, FR-057: the player also plays a unit or section test-out or a challenge, which have no teaching
 * cards. FR-224: and an author's preview, which has no session id and whose completion is only
 * its accuracy. FR-094: and a drill on one item. FR-245: and a topic session. FR-246: and a
 * practice mode session. FR-248: and a component session. FR-250: and a study list session. FR-252: and a character practice session. FR-253: and a story's questions. FR-254: and a listening session.
 */
export type PlayerSession =
  | LessonSession
  | TestOutSession
  | SectionTestOutSession
  | UnitChallengeSession
  | LessonPreview
  | ReviewSession
  | DrillSession
  | TopicSession
  | PracticeModeSession
  | StudyListSession
  | StorySession
  | ComponentSession
  | ListeningSession
  | CharacterPracticeSession;
export type PlayerCompletion =
  | LessonCompletion
  | TestOutCompletion
  | SectionTestOutCompletion
  | UnitChallengeCompletion
  | DrillCompletion
  | TopicCompletion
  | PracticeModeCompletion
  | StudyListCompletion
  | StoryCompletion
  | ComponentCompletion
  | ListeningCompletion
  | CharacterPracticeCompletion
  | Pick<LessonCompletion, 'accuracy'>;

const teachingCards = (session: PlayerSession | null) =>
  session && 'teachingCards' in session ? session.teachingCards : [];

/**
 * Whether the card at `card` is due: it comes before the exercise up next (Product Spec section
 * 5, #237: a kanji's reading card shows after its meaning exercises). The first pass plays the
 * exercises in session order, one presentation each, so a card is due once `before` exercises
 * have been presented: a card after the last exercise shows before the retry round. Sessions
 * saved before #237 have every card at 0, so they all show before the first exercise.
 */
const cardDue = (session: PlayerSession | null, card: number, step: number) => {
  const next = teachingCards(session)[card];
  return next !== undefined && next.before <= step;
};

/** A unit or section test-out (FR-024, FR-259); a unit's challenge is none. */
export const isTestOut = (session: PlayerSession): boolean =>
  'sectionId' in session || ('unitId' in session && !('challenge' in session));

/**
 * FR-260, FR-262: the answers the server kept, by exercise index; none for a review, which marks
 * its answered exercises itself, and a preview, which is not saved.
 */
export const savedAnswers = (session: PlayerSession): Record<string, CompletionResponse> =>
  ('answers' in session && session.answers) || {};

/** FR-134: how long "can't listen now" skips listening exercises. */
export const LISTENING_SKIP_MS = 15 * 60_000;

/**
 * FR-134, FR-135: whether the exercise at `index` needs audio the learner can't hear now: they
 * can't listen, or the device has no voice and the exercise's server clip did not load (owner
 * decision on #68). While its clip is still being tried, the exercise plays. FR-074: or needs a
 * drawing from a learner who can't draw now.
 */
const blocked = (state: PlayerState, index: number | undefined) => {
  if (index === undefined) return false;
  const type = state.session?.exercises[index]?.type ?? '';
  if (DRAWING_EXERCISE_TYPES.includes(type)) return state.drawingOff;
  return (
    LISTENING_EXERCISE_TYPES.includes(type) &&
    (state.listeningOff || (!state.canSpeak && state.clips[index] === false))
  );
};

/**
 * After a card, or after the intro or feedback: the next due card, else the next exercise. A
 * listening exercise the learner can't hear is skipped when it comes up, so a voice that loads
 * late (Chrome lists none at first) still plays the ones after it: it counts as presented, with
 * a skip marker as its response unless it already has one (FR-134, FR-135).
 */
function advance(state: PlayerState, card: number, queue: number[]): PlayerState {
  if (cardDue(state.session, card, state.step)) return { ...state, phase: 'teaching', card, queue };
  const [head, ...rest] = queue;
  if (blocked(state, head)) {
    const responses = [...state.responses];
    responses[head!] ??= { skipped: true };
    return advance({ ...state, ...freshExercise, step: state.step + 1, responses }, card, rest);
  }
  return { ...state, phase: queue.length ? 'answering' : 'completing', card, queue };
}

/**
 * Skips the current exercise if the learner can't hear or draw it now, and no answer
 * was checked yet: a wrong first try is never turned into a skip.
 */
const skipCurrent = (state: PlayerState) =>
  state.phase === 'answering' && state.attempts.length === 0 && blocked(state, state.queue[0])
    ? advance(state, state.card, state.queue)
    : state;

/**
 * The lesson player state machine (SDD section 9, Product Spec section 4): intro, teaching
 * cards, answering (with one second try), feedback, the retry round, completing and results.
 * Grades come from the shared grader in the browser (NFR-03); the server re-grades on completion.
 */
export type PlayerPhase =
  'loading' | 'intro' | 'teaching' | 'answering' | 'feedback' | 'completing' | 'results';

export interface PlayerState {
  phase: PlayerPhase;
  session: PlayerSession | null;
  /**
   * The teaching card shown while teaching; otherwise how many cards have been shown, so the
   * next card to show (cards are in the order they show, by `before`).
   */
  card: number;
  /** Exercise indexes still to play; the head is the current one. FR-047: misses go to the end. */
  queue: number[];
  /** Exercises presented so far; keys the renderer so a re-presented exercise starts fresh. */
  step: number;
  /** The latest answer the renderer reported; undefined until it reports one. */
  answer: unknown;
  /** Checked answers of the current presentation: one, or two after a wrong first (FR-046). */
  attempts: unknown[];
  /** The grade of the last checked answer. */
  grade: GradeResult | null;
  /**
   * FR-053: each exercise's first-pass response in session order, or a skip marker for a skipped
   * listening (FR-134) or drawing (FR-074) exercise; the retry round adds none.
   */
  responses: (CompletionResponse | undefined)[];
  /** FR-135: whether the device has a voice; listening exercises are skipped without one. */
  canSpeak: boolean;
  /** FR-134: the learner can't listen now, so listening exercises are skipped. */
  listeningOff: boolean;
  /** FR-074: the learner can't draw now, so this lesson's drawing exercises are skipped. */
  drawingOff: boolean;
  /** FR-135: by exercise index, whether a listening exercise's server clip loaded. */
  clips: Record<number, boolean>;
  completion: PlayerCompletion | null;
  error: unknown;
}

export type PlayerAction =
  /** FR-257: back to loading, for the lesson's next round. */
  | { type: 'restarted' }
  /** FR-262: `missed` are the kept answers that were wrong; they come back at the end (FR-047). */
  | { type: 'loaded'; session: PlayerSession; missed?: readonly number[] }
  /** The primary action: start, next card, continue after feedback, retry a failed completion. */
  | { type: 'next' }
  /** FR-135: whether the device can speak; without a voice, listening exercises are skipped. */
  | { type: 'canSpeak'; canSpeak: boolean }
  /** FR-134: "can't listen now", or its 15 minutes are over (`off: false`). */
  | { type: 'listeningOff'; off: boolean }
  /** FR-074: "can't draw now". */
  | { type: 'drawingOff' }
  /** FR-135: whether the server clip of the listening exercise at `index` loaded. */
  | { type: 'clipChecked'; index: number; playable: boolean }
  | { type: 'answered'; answer: unknown }
  /** The grade of the current answer on its own, from gradeResponse. */
  | { type: 'checked'; grade: GradeResult }
  /** FR-046: the server queued a missed review exercise again at the end; it plays as a new one. */
  | { type: 'retryQueued'; exercise: ReviewExercise }
  | { type: 'completed'; completion: PlayerCompletion }
  | { type: 'failed'; error: unknown };

export const initialPlayerState: PlayerState = {
  phase: 'loading',
  session: null,
  card: 0,
  queue: [],
  step: 0,
  answer: undefined,
  attempts: [],
  grade: null,
  responses: [],
  canSpeak: true,
  listeningOff: false,
  drawingOff: false,
  clips: {},
  completion: null,
  error: null,
};

const freshExercise = { answer: undefined, attempts: [], grade: null };

export function lessonPlayerReducer(state: PlayerState, action: PlayerAction): PlayerState {
  switch (action.type) {
    case 'restarted':
      return {
        ...initialPlayerState,
        canSpeak: state.canSpeak,
        listeningOff: state.listeningOff,
        drawingOff: state.drawingOff,
      };

    case 'loaded': {
      // The server sends cards in showing order; a stable sort by position makes sure of it.
      // A practice mode's cards (FR-246) all come first, so they need none.
      const session =
        'teachingCards' in action.session && !('practiceMode' in action.session)
          ? {
              ...action.session,
              teachingCards: [...action.session.teachingCards].sort((a, b) => a.before - b.before),
            }
          : action.session;
      const saved = savedAnswers(action.session);
      // FR-262: the cards that came before an answered exercise are not shown again.
      const step = Object.keys(saved).length;
      return {
        ...initialPlayerState,
        canSpeak: state.canSpeak,
        listeningOff: state.listeningOff,
        drawingOff: state.drawingOff,
        phase: 'intro',
        session,
        step,
        card: teachingCards(session).filter((c) => c.before < step).length,
        // FR-114: a resumed review skips exercises already answered (the server rejects a second answer).
        // FR-260, FR-262: any other resumed session goes on after the answers the server kept.
        queue: [
          ...action.session.exercises.flatMap((e, i) =>
            ('correct' in e && (e.correct !== null || e.skipped)) || saved[i] ? [] : [i],
          ),
          ...(action.missed ?? []),
        ],
        responses: action.session.exercises.map((_, i) => saved[i]),
      };
    }

    case 'canSpeak':
      return skipCurrent({ ...state, canSpeak: action.canSpeak });

    case 'listeningOff':
      return skipCurrent({ ...state, listeningOff: action.off });

    case 'drawingOff':
      return skipCurrent({ ...state, drawingOff: true });

    case 'clipChecked':
      return skipCurrent({ ...state, clips: { ...state.clips, [action.index]: action.playable } });

    case 'next':
      switch (state.phase) {
        case 'intro':
          return advance(state, state.card, state.queue);
        case 'teaching':
          return advance(state, state.card + 1, state.queue);
        case 'feedback': {
          const [current, ...rest] = state.queue;
          // FR-047, FR-168: a miss comes back at the end; nothing ever ends the lesson early.
          // A review's retry is a new exercise the server appends (retryQueued), not this one again.
          const isReview = 'itemId' in (state.session?.exercises[current!] ?? {});
          const queue = state.grade?.result === 'wrong' && !isReview ? [...rest, current!] : rest;
          return advance({ ...state, ...freshExercise, step: state.step + 1 }, state.card, queue);
        }
        case 'completing':
          return { ...state, error: null };
        default:
          return state;
      }

    case 'answered':
      if (state.phase !== 'answering') return state;
      // An empty answer ('' or []) is no answer, so Check stays unusable. A new answer clears a
      // grading error.
      return {
        ...state,
        answer:
          action.answer === '' || (Array.isArray(action.answer) && !action.answer.length)
            ? undefined
            : action.answer,
        error: null,
      };

    case 'checked': {
      if (state.phase !== 'answering' || state.answer === undefined) return state;
      const attempts = [...state.attempts, state.answer];
      // FR-046: a first wrong answer gets one immediate second try without the answer shown.
      if (action.grade.result === 'wrong' && attempts.length === 1) {
        // The answer is cleared, so the second try needs a new one.
        return { ...state, attempts, answer: undefined, grade: action.grade };
      }
      const index = state.queue[0]!;
      const responses = [...state.responses];
      responses[index] ??= { attempts };
      return { ...state, phase: 'feedback', attempts, grade: action.grade, responses };
    }

    case 'retryQueued': {
      if (!state.session) return state;
      const exercises = [...state.session.exercises, action.exercise];
      return {
        ...state,
        session: { ...state.session, exercises } as PlayerSession,
        queue: [...state.queue, exercises.length - 1],
        responses: [...state.responses, undefined],
      };
    }

    case 'completed':
      return { ...state, phase: 'results', completion: action.completion, error: null };

    case 'failed':
      return { ...state, error: action.error };
  }
}
