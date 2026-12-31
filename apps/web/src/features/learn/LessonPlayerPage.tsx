import { Suspense, useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  DRAWING_EXERCISE_TYPES,
  LISTENING_EXERCISE_TYPES,
  UnknownLanguagePluginError,
  acceptsAnswerReports,
  gradeResponse,
  payloadItemIds,
} from '@manabi/core';
import type { ActiveBooster, CompletionResponse, ReviewExercise } from '@manabi/core';
import { PageTitle } from '../../state/pageTitle';
import { useCelebrate, useHoldCelebrations } from '../../state/celebrations';
import { ActivePluginContext, loadPlugins, plugins } from '../../state/plugins';
import { useApi, useSession, useSettings } from '../../state/session';
import { useSound } from '../../theme';
import { MixedText, isImeKeyEvent } from '../../ui';
import { usePreloadedClips } from '../audio/preload';
import { SpeechProvider, clipUrl } from '../audio/speech';
import { apiErrorMessage } from '../auth/ui';
import { audioOwner } from '../exercises/Heard';
import { WordBankAlternative } from '../exercises/WordBankAlternative';
import { getExerciseRenderer } from '../exercises/registry';
import { PROMPT_ID } from '../exercises/ui';
import { LibraryLinksContext } from '../text/WordCard';
import { AnswerWords } from './AnswerWords';
import { BoosterChip } from './BoosterChip';
import { ListeningGate } from './ListeningGate';
import { PlayerIntro } from './PlayerIntro';
import { PlayerResults, ReviewResults } from './PlayerResults';
import { ReportAnswerButton } from './ReportAnswerButton';
import { TeachingStep } from './TeachingCards';
import { initialPlayerState, isTestOut, lessonPlayerReducer, savedAnswers } from './lessonPlayer';
import type { PlayerCompletion } from './lessonPlayer';
import { playerMode } from './playerModes';
import type { PlayerModeId } from './playerModes';
import {
  missedAnswers,
  pluginOf,
  pluginsOf,
  previewAccuracy,
  sessionTitle,
  unknownPlugin,
} from './playerSession';
import {
  Action,
  Bar,
  Body,
  Close,
  Dock,
  DoneLink,
  Screen,
  SkipButton,
  Top,
  icons,
} from './playerStyles';
import { useKeptAnswers, useReviewAnswers } from './savingAnswers';
import { upcomingClips } from './upcomingClips';

/**
 * FR-046, FR-047, FR-168, Product Spec section 4: the full-screen lesson player. Its route's `mode`
 * says what it plays: a lesson, or another kind of session (`playerModes`).
 */
export default function LessonPlayerPage({ mode }: { mode: PlayerModeId }) {
  const { t } = useTranslation();
  const api = useApi();
  const { user } = useSession();
  const params = useParams();
  const { pathname, search, state: link } = useLocation();
  const { start, exit: exitOf, exitReplaces } = playerMode(mode);
  const { activeCourseId } = useSettings();
  const address = { params, search: new URLSearchParams(search), activeCourseId };
  const review = mode === 'review';
  const [state, dispatch] = useReducer(lessonPlayerReducer, initialPlayerState);
  const { phase, session, error } = state;
  const celebrate = useCelebrate();
  // FR-165: no celebration covers a live exercise; they wait for the results (or for leaving).
  useHoldCelebrations(['loading', 'intro', 'teaching', 'answering', 'feedback'].includes(phase));
  const bodyRef = useRef<HTMLElement>(null);
  const actionRef = useRef<HTMLButtonElement>(null);

  // FR-169: the active booster's countdown; read again on the results, which may have earned one.
  const [booster, setBooster] = useState<ActiveBooster | null>(null);
  const atResults = phase === 'results';
  useEffect(() => {
    let current = true;
    api.GET('/api/v1/me/stats').then(
      (stats) => current && setBooster(stats.booster),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [api, atResults]);

  // FR-257: "Next round" on the results loads the lesson's next session in place.
  const [playing, setPlaying] = useState(0);
  useEffect(() => {
    let current = true;
    const load = async () => {
      const loaded = await start(api, address);
      await loadPlugins(pluginsOf(loaded));
      return loaded;
    };
    load().then(
      (loaded) => {
        if (!current) return;
        const unknown = unknownPlugin(loaded);
        dispatch(
          unknown === undefined
            ? { type: 'loaded', session: loaded, missed: missedAnswers(loaded) }
            : { type: 'failed', error: new UnknownLanguagePluginError(unknown) },
        );
      },
      (err: unknown) => current && dispatch({ type: 'failed', error: err }),
    );
    return () => {
      current = false;
    };
    // The address says which session it is.
  }, [api, playing, start, pathname, search]);

  // FR-052: one key per session, so a retried or repeated completion is applied once.
  const { responses } = state;
  useEffect(() => {
    if (phase !== 'completing' || error || !session || !('plugin' in session)) return;
    const body = { responses: responses.filter((r): r is CompletionResponse => r !== undefined) };
    if (!('id' in session)) {
      const accuracy = previewAccuracy(session, body.responses, plugins.get(session.plugin));
      return dispatch({ type: 'completed', completion: { accuracy } });
    }
    let current = true;
    const params = { path: { id: String(session.id) } };
    // FR-058: a challenge completes like a lesson.
    const done: Promise<PlayerCompletion> = isTestOut(session)
      ? api.POST('/api/v1/test-out-sessions/{id}/complete', {
          params,
          body,
          idempotencyKey: `test-out-session-${session.id}`,
        })
      : api.POST('/api/v1/lesson-sessions/{id}/complete', {
          params,
          body,
          idempotencyKey: `lesson-session-${session.id}`,
        });
    done.then(
      (completion) => {
        if (!current) return;
        dispatch({ type: 'completed', completion });
        // FR-165: the results screen, then any achievement it unlocked.
        if ('achievements' in completion) celebrate(completion.achievements);
      },
      (err: unknown) => current && dispatch({ type: 'failed', error: err }),
    );
    return () => {
      current = false;
    };
  }, [api, phase, error, session, responses, celebrate]);

  const exerciseIndex = state.queue[0];
  const exercise = exerciseIndex === undefined ? undefined : session?.exercises[exerciseIndex];
  const pluginId =
    (exercise && pluginOf(exercise)) || (session && 'plugin' in session ? session.plugin : '');
  const plugin = pluginId ? plugins.get(pluginId) : undefined;

  // FR-135 (owner decision on #68): without a device voice, a listening exercise plays if its
  // server clip loads. Only the exercise up next is tried, so a voice that loads a moment late
  // (Chrome) costs at most one clip; the browser keeps the clip for the play.
  const clipTried = exerciseIndex === undefined ? true : state.clips[exerciseIndex] !== undefined;
  useEffect(() => {
    if (state.canSpeak || clipTried || !exercise || exerciseIndex === undefined) return;
    if (!LISTENING_EXERCISE_TYPES.includes(exercise.type)) return;
    let current = true;
    const owner = audioOwner(exercise.payload.audio);
    const loaded = owner
      ? fetch(clipUrl(owner)).then(
          (r) => r.ok,
          () => false,
        )
      : Promise.resolve(false);
    void loaded.then(
      (playable) => current && dispatch({ type: 'clipChecked', index: exerciseIndex, playable }),
    );
    return () => {
      current = false;
    };
  }, [state.canSpeak, clipTried, exercise, exerciseIndex]);

  // FR-114: a review saves its answers itself, one by one; any other session keeps them.
  const saving = useReviewAnswers(review, state, exercise as ReviewExercise | undefined, dispatch);
  useKeptAnswers(review ? null : session, responses);

  usePreloadedClips(upcomingClips(state, plugin));

  const onAnswer = useCallback((answer: unknown) => dispatch({ type: 'answered', answer }), []);

  // Focus management: a new screen focuses its content, feedback focuses Continue.
  useEffect(() => {
    if (phase === 'feedback') actionRef.current?.focus();
    else bodyRef.current?.focus();
  }, [phase, state.step, state.card]);

  function act() {
    // A review's Continue waits for the save; after a failed one, it tries again.
    if (review && (phase === 'completing' || (phase === 'feedback' && (saving.waiting || error)))) {
      if (error) saving.retry();
      return;
    }
    if (phase !== 'answering') return dispatch({ type: 'next' });
    if (state.answer === undefined || !exercise || !plugin) return;
    // NFR-03: graded here with the shared grader, no network round-trip.
    try {
      dispatch({
        type: 'checked',
        grade: gradeResponse(exercise, { attempts: [state.answer] }, plugin),
      });
    } catch (err) {
      // A malformed payload or answer: say so rather than fail silently.
      dispatch({ type: 'failed', error: err });
    }
  }

  // SDD section 9: Enter checks or continues. Other buttons and links keep their own Enter.
  // An Enter that confirms IME text is not an answer, also on WebKit (FR-142, isImeKeyEvent).
  function onKeyDown(event: ReactKeyboardEvent) {
    const target = event.target as Element;
    if (event.key !== 'Enter' || isImeKeyEvent(event.nativeEvent)) return;
    if (target.closest('button, a, select, textarea') && target !== actionRef.current) return;
    event.preventDefault();
    act();
  }

  const { grade } = state;
  let tone: Exclude<keyof typeof icons, 'close'> | null = null;
  let message = '';
  if (phase === 'answering' && grade) {
    tone = 'tryAgain';
    message = t('player.tryAgain');
  } else if (phase === 'feedback' && grade?.result === 'wrong') {
    tone = 'wrong';
    message = grade.feedback
      ? t('player.wrong', { answer: grade.feedback })
      : t('player.wrongNoAnswer');
  } else if (phase === 'feedback' && grade) {
    tone = 'correct';
    message =
      grade.result === 'near-miss'
        ? `${t('player.correct')} ${grade.hint}`
        : grade.feedback
          ? t('player.correctAlso', { answer: grade.feedback })
          : t('player.correct');
  }

  // FR-167: effects play on feedback and on the results screen, if sound is on.
  const play = useSound();
  const outcome =
    phase === 'feedback' && grade ? (grade.result === 'wrong' ? 'wrong' : 'correct') : null;
  const inResults = phase === 'results';
  useEffect(() => {
    if (outcome) play(outcome);
  }, [outcome]);
  useEffect(() => {
    if (inResults) play('complete');
  }, [inResults]);

  // FR-257: the rounds still to play after this one; 0 for a completed lesson and other sessions.
  const done = state.completion;
  const roundsLeft =
    done && 'roundsDone' in done && 'rounds' in done
      ? (done.rounds ?? 0) - (done.roundsDone ?? 0)
      : 0;

  const title = session && sessionTitle(t, session, plugin);
  const heading = title && <MixedText text={title} lang={plugin?.code} />;
  let content;
  let actionLabel = t('player.next');
  if (error && phase !== 'completing' && phase !== 'answering') {
    content = (
      <p role="alert">
        {error instanceof UnknownLanguagePluginError
          ? t('player.unknownLanguage')
          : apiErrorMessage(t, error)}
      </p>
    );
  } else if (phase === 'loading') {
    content = <p role="status">{t('app.loading')}</p>;
  } else if (phase === 'intro' && session) {
    content = (
      <PlayerIntro session={session} heading={heading} plugin={plugin} left={state.queue.length} />
    );
    // FR-260, FR-262: a resumed session has answers the server kept.
    const resumed = Object.keys(savedAnswers(session)).length > 0;
    actionLabel = t(resumed ? 'player.resume' : 'player.start');
  } else if (phase === 'teaching' && session && plugin) {
    content = <TeachingStep session={session} index={state.card} plugin={plugin} />;
  } else if (exercise && plugin && (phase === 'answering' || phase === 'feedback')) {
    const Renderer = getExerciseRenderer(exercise.type);
    content = (
      <Suspense fallback={<p>{t('app.loading')}</p>}>
        {phase === 'answering' && !!error && <p role="alert">{t('player.gradeFailed')}</p>}
        <WordBankAlternative
          key={state.step}
          type={exercise.type}
          payload={exercise.payload}
          plugin={plugin}
          preferred={user?.settings.preferWordBank ?? false}
          onAnswer={onAnswer}
        >
          <Renderer
            payload={exercise.payload}
            plugin={plugin}
            onAnswer={onAnswer}
            checked={phase === 'feedback'}
          />
        </WordBankAlternative>
      </Suspense>
    );
    actionLabel = phase === 'feedback' ? t('player.continue') : t('player.check');
  }
  if (review && phase === 'feedback' && error) {
    actionLabel = t('player.retry');
  } else if (review && phase === 'completing' && error) {
    // A last skip that failed to save: show why, and Retry sends it again.
    content = <p role="alert">{apiErrorMessage(t, error)}</p>;
    actionLabel = t('player.retry');
  } else if (review && phase === 'completing') {
    content = <ReviewResults tally={saving.tally} />;
  } else if (phase === 'completing') {
    content = error ? (
      <p role="alert">{apiErrorMessage(t, error)}</p>
    ) : (
      <p role="status">{t('player.saving')}</p>
    );
    actionLabel = t('player.retry');
  } else if (phase === 'results' && state.completion) {
    content = (
      <PlayerResults
        completion={state.completion}
        roundsLeft={roundsLeft}
        session={session}
        plugin={plugin}
      />
    );
  }

  const total = session?.exercises.length ?? 0;
  const exit = exitOf({ ...address, from: (link as { from?: string } | null)?.from });
  const showAction =
    ['intro', 'teaching', 'answering', 'feedback'].includes(phase) ||
    (phase === 'completing' && !!error);
  const actionDisabled =
    (phase === 'answering' && state.answer === undefined) ||
    (review && phase === 'feedback' && saving.waiting && !error);

  // FR-054: a wrong typed answer can be reported as one that should be accepted. A preview has no
  // session to report from.
  const lastAnswer = state.attempts.at(-1);
  const reportable =
    phase === 'feedback' &&
    grade?.result === 'wrong' &&
    !!session &&
    'id' in session &&
    !!exercise &&
    acceptsAnswerReports(exercise) &&
    typeof lastAnswer === 'string' &&
    // A test-out has no lesson to pin into: a generated exercise there needs an item to pin at.
    // shortcut: this also hides authored test-out exercises that name no item; keep each
    // exercise's lesson in the test-out state if those need reports.
    !(
      ('unitId' in session || 'sectionId' in session) &&
      payloadItemIds(exercise.payload).length === 0
    ) &&
    // A practice mode's exercises are plugin-generated with no stored exercise, item or lesson.
    !('practiceMode' in session);

  return (
    <SpeechProvider locale={plugin?.ttsVoice.locale ?? ''}>
      {/* WCAG 3.1.2: the player is outside the app's layout, so it says whose words these are. */}
      <ActivePluginContext.Provider value={plugin ?? null}>
        {/* FR-093: a word card's library link would abandon the session. */}
        <LibraryLinksContext.Provider value={false}>
          <Screen onKeyDown={onKeyDown}>
            {title && <PageTitle title={title} lang={plugin?.code} />}
            <Top>
              <Close to={exit} replace={exitReplaces} aria-label={t('player.close')}>
                <X size={26} aria-hidden="true" />
              </Close>
              {session && (
                <progress
                  aria-label={t('player.progress')}
                  value={total - state.queue.length}
                  max={total}
                />
              )}
              <BoosterChip booster={booster} />
            </Top>
            <Body
              ref={bodyRef}
              tabIndex={-1}
              aria-label={
                phase === 'answering' || phase === 'feedback' ? t('player.exercise') : undefined
              }
              // The question is read when the focus comes here (WCAG 1.3.1, 2.4.3).
              aria-describedby={phase === 'answering' ? PROMPT_ID : undefined}
            >
              {content}
            </Body>
            {/* IF-03 / SDD section 9: one live region for feedback; NFR-31: icon and text with color. */}
            <Dock tone={tone} role="region" aria-label={t('player.controls')}>
              <Bar tone={tone} role="status" aria-live="polite">
                {tone && <span aria-hidden="true">{icons[tone]}</span>}
                {message && (
                  <span>
                    <MixedText text={message} lang={plugin?.code} />
                  </span>
                )}
              </Bar>
              {phase === 'feedback' && exercise && plugin && (
                <AnswerWords exercise={exercise} plugin={plugin} />
              )}
              {reportable && (
                <ReportAnswerButton
                  key={state.step}
                  session={{ kind: review ? 'review' : 'lesson', id: session.id }}
                  exercise={exercise}
                  answer={lastAnswer}
                  onSent={() => actionRef.current?.focus()}
                />
              )}
              {session && (
                <ListeningGate
                  key={user?.id}
                  dispatch={dispatch}
                  userId={user?.id}
                  offer={
                    phase === 'answering' &&
                    state.attempts.length === 0 &&
                    LISTENING_EXERCISE_TYPES.includes(exercise?.type ?? '')
                  }
                />
              )}
              {/* FR-074, WCAG 2.1.1: drawing needs a pointer, so there is a way past it, as FR-134. */}
              {!review &&
                phase === 'answering' &&
                state.attempts.length === 0 &&
                DRAWING_EXERCISE_TYPES.includes(exercise?.type ?? '') && (
                  <SkipButton
                    variant="quiet"
                    type="button"
                    onClick={() => dispatch({ type: 'drawingOff' })}
                  >
                    {t('player.cantDraw')}
                  </SkipButton>
                )}
              {showAction && (
                <Action
                  ref={actionRef}
                  type="button"
                  aria-disabled={actionDisabled}
                  onClick={() => !actionDisabled && act()}
                >
                  {actionLabel}
                </Action>
              )}
              {phase === 'results' && roundsLeft > 0 && (
                <Action
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'restarted' });
                    setPlaying((n) => n + 1);
                  }}
                >
                  {t('player.nextRound')}
                </Action>
              )}
              {(phase === 'results' || (review && phase === 'completing' && !error)) && (
                <DoneLink to={exit} replace={exitReplaces}>
                  {t('player.done')}
                </DoneLink>
              )}
            </Dock>
          </Screen>
        </LibraryLinksContext.Provider>
      </ActivePluginContext.Provider>
    </SpeechProvider>
  );
}
