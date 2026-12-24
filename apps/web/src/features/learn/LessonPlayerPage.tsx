import type { Dispatch } from 'react';
import {
  Fragment,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import styled from '@emotion/styled';
import { Check, X } from 'lucide-react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import {
  DRAWING_EXERCISE_TYPES,
  LISTENING_EXERCISE_TYPES,
  TEST_OUT_PASS_ACCURACY,
  UnknownLanguagePluginError,
  acceptsAnswerReports,
  gradeResponse,
  payloadItemIds,
} from '@manabi/core';
import type {
  ActiveBooster,
  Item,
  Tile,
  UnlockedAchievement,
  AnswerText,
  ChoicePayload,
  CompletionResponse,
  ExerciseResponse,
  LanguagePlugin,
  PromptWord,
  ReviewExercise,
  ReviewSession,
  TeachingCard as TeachingCardData,
  TeachingCardFields,
} from '@manabi/core';
import { SpeakerButton } from '../audio/SpeakerButton';
import type { ClipOwner } from '../audio/speech';
import { usePreloadedClips } from '../audio/preload';
import { SpeechProvider, clipUrl, useSpeech } from '../audio/speech';
import { audioOwner } from '../exercises/Heard';
import { useCelebrate, useHoldCelebrations } from '../../state/celebrations';
import { ActivePluginContext, plugins } from '../../state/plugins';
import { useApi, useSession } from '../../state/session';
import { Confetti, contrastRatio, panel, tapTarget, useSound, wash } from '../../theme';
import { Button, MixedText, isImeKeyEvent } from '../../ui';
import { PageTitle } from '../../state/pageTitle';
import { PROMPT_ID } from '../exercises/ui';
import { apiErrorMessage } from '../auth/ui';
import { getExerciseRenderer } from '../exercises/registry';
import { WordBankAlternative } from '../exercises/WordBankAlternative';
import { SentenceCredit } from '../library/SentenceCredit';
import { AnnotatedText } from '../text/AnnotatedText';
import { LibraryLinksContext } from '../text/WordCard';
import { BoosterChip } from './BoosterChip';
import { LessonResults, Stat, Stats } from './LessonResults';
import { lessonIcons } from './PathTrack';
import { ReportAnswerButton } from './ReportAnswerButton';

import {
  LISTENING_SKIP_MS,
  initialPlayerState,
  isTestOut,
  lessonPlayerReducer,
  savedAnswers,
} from './lessonPlayer';
import type { PlayerAction, PlayerCompletion, PlayerSession, PlayerState } from './lessonPlayer';

// FR-071: Hanzi Writer loads only when a teaching card animates strokes (NFR-04 first load).
const StrokeCanvas = lazy(() =>
  import('../strokes/StrokeCanvas').then((m) => ({ default: m.StrokeCanvas })),
);

// NFR-31: every feedback color comes with an icon (and text).
const icons = {
  correct: <Check size={18} strokeWidth={3.5} />,
  tryAgain: '!',
  wrong: <X size={18} strokeWidth={3.5} />,
};
type Tone = keyof typeof icons;

/** IF-12 (#451): from here up the action sits under the content, not at the bottom of the screen. */
const WIDE = '@media (min-width: 768px)';

// Product Spec section 2: full screen at all sizes, outside the tab layout.
const Screen = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  max-width: 640px;
  margin: 0 auto;
  padding: ${({ theme }) => theme.spacing(3)} ${({ theme }) => theme.spacing(4)} 0;
  ${WIDE} {
    padding: ${({ theme }) => theme.spacing(4)};
    padding-top: ${({ theme }) => theme.spacing(8)};
  }
`;

const Top = styled.header`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(3)};
  margin-bottom: ${({ theme }) => theme.spacing(6)};
  progress {
    flex: 1;
    height: 14px;
  }
`;

const Close = styled(Link)`
  ${({ theme }) => tapTarget(theme)};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-left: -${({ theme }) => theme.spacing(2)};
  border-radius: 50%;
  color: ${({ theme }) => theme.colors.textMuted};
  text-decoration: none;
  &:hover {
    color: ${({ theme }) => theme.colors.text};
  }
`;

const Body = styled.main`
  flex: 1;
  padding-bottom: ${({ theme }) => theme.spacing(4)};
  ${WIDE} {
    flex: none;
  }
  &:focus {
    outline: none;
  }
  > [role='note'] {
    padding: ${({ theme }) => theme.spacing(3)} ${({ theme }) => theme.spacing(4)};
    border-radius: ${({ theme }) => theme.radii.medium};
    background: ${({ theme }) => wash(theme, theme.colors.primary, 10)};
    text-align: center;
  }
`;

/**
 * The feedback and what to do next, one block: at the bottom of the screen on phones, tinted edge
 * to edge by how the answer was; directly under the content, as a card, from 768 px (IF-12).
 */
const Dock = styled.div<{ tone: Tone | null }>`
  position: sticky;
  bottom: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing(3)};
  margin: 0 -${({ theme }) => theme.spacing(4)};
  padding: ${({ theme }) => theme.spacing(4)};
  padding-bottom: max(${({ theme }) => theme.spacing(4)}, env(safe-area-inset-bottom));
  background: ${({ tone, theme }) =>
    tone ? wash(theme, theme.colors[tone], 14) : theme.colors.background};
  /* On a short or zoomed screen it would hide the exercise (WCAG 1.4.10, 2.4.11). */
  @media (max-height: 480px) {
    position: static;
  }
  ${WIDE} {
    position: static;
    margin: 0;
    padding: ${({ tone, theme }) => (tone ? theme.spacing(5) : `${theme.spacing(4)} 0`)};
    border-radius: ${({ theme }) => theme.radii.large};
  }
  > p {
    margin: 0;
  }
`;

const Bar = styled.div<{ tone: Tone | null }>`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing(3)};
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 1.35;
  /* Empty, it still announces, but takes up no gap. */
  &:empty {
    margin-bottom: -${({ theme }) => theme.spacing(3)};
  }
  [aria-hidden] {
    flex: none;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    margin-top: -2px;
    border-radius: 50%;
    background: ${({ tone, theme }) => (tone ? theme.colors[tone] : 'none')};
    /* WCAG 1.4.11: the icon needs 3:1 on its tone. */
    color: ${({ tone, theme }) =>
      tone && contrastRatio(theme.colors[tone], '#ffffff') < 3 ? '#000000' : '#ffffff'};
  }
`;

/** The answer's words and its sound, on one line where they fit. */
const Said = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing(2)} ${({ theme }) => theme.spacing(4)};
  &:empty {
    display: none;
  }
  > p {
    margin: 0;
    font-size: 1.125rem;
  }
`;

const Action = styled(Button)`
  width: 100%;
  min-height: 52px;
  font-size: 1.0625rem;
`;

const DoneLink = Action.withComponent(Link);

const Term = styled.p`
  margin: ${({ theme }) => theme.spacing(2)} 0 ${({ theme }) => theme.spacing(5)};
  font-size: 4rem;
  line-height: 1.3;
  text-align: center;
`;

/** FR-267: a whole saying, which has to fit a phone. */
const Phrase = styled(Term)`
  font-size: 2rem;
  line-height: 1.6;
`;

/** Room for the readings above each line. */
const Example = styled.dd`
  line-height: 1.9;
`;

const Card = styled.div`
  ${({ theme }) => panel(theme)};
  padding: ${({ theme }) => theme.spacing(5)};
  ${WIDE} {
    max-height: 60dvh;
    overflow-y: auto;
  }
  dl {
    margin: 0;
  }
  ${Term} ~ dl,
  ${Phrase} ~ dl {
    text-align: center;
  }
  dt {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }
  dd {
    margin: 0 0 ${({ theme }) => theme.spacing(2)};
    font-size: ${({ theme }) => theme.fontSizes.title};
  }
  caption {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
    text-align: start;
  }
  table {
    margin-bottom: ${({ theme }) => theme.spacing(2)};
    border-collapse: collapse;
  }
  th,
  td {
    padding: ${({ theme }) => theme.spacing(1)} ${({ theme }) => theme.spacing(3)}
      ${({ theme }) => theme.spacing(1)} 0;
    text-align: start;
  }
`;

const Speakers = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing(2)};
  ${Card} & {
    margin-top: ${({ theme }) => theme.spacing(3)};
    justify-content: center;
  }
`;

const SkipButton = styled(Button)`
  align-self: center;
  color: ${({ theme }) => theme.colors.textMuted};
`;

/** What a lesson is, before it starts: its type's icon, its title and what it brings. */
const Intro = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: ${({ theme }) => theme.spacing(4)};
  text-align: center;
  > span {
    display: grid;
    place-items: center;
    width: 88px;
    height: 88px;
    margin-bottom: ${({ theme }) => theme.spacing(4)};
    border-radius: 50%;
    background: ${({ theme }) => wash(theme, theme.colors.primary, 14)};
    color: ${({ theme }) => theme.colors.primary};
  }
  h1 {
    margin-bottom: ${({ theme }) => theme.spacing(1)};
  }
  p {
    margin: 0 0 ${({ theme }) => theme.spacing(2)};
    color: ${({ theme }) => theme.colors.textMuted};
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: ${({ theme }) => theme.spacing(2)};
    margin: ${({ theme }) => theme.spacing(3)} 0 ${({ theme }) => theme.spacing(5)};
    padding: 0;
    list-style: none;
  }
  li {
    ${({ theme }) => panel(theme)};
    padding: ${({ theme }) => theme.spacing(2)} ${({ theme }) => theme.spacing(4)};
    border-radius: ${({ theme }) => theme.radii.medium};
    font-size: 1.375rem;
    text-align: center;
  }
  li > span,
  li [role='button'] {
    justify-content: center;
  }
`;

const Saved = styled.div`
  text-align: center;
`;

/** Product Spec section 5: a kanji's words, each as term, reading and meaning on one line. */
const WordList = styled.ul`
  padding: 0;
  list-style: none;
  li {
    display: flex;
    flex-wrap: wrap;
    gap: ${({ theme }) => theme.spacing(2)};
  }
`;

/**
 * The distinct new items of these teaching cards, in card order. Refresher cards re-present items
 * from earlier lessons, so they are left out (FR-041, #256).
 */
/**
 * FR-093 (owner decision on #76): text that is exactly one item is tappable as that item. Its
 * reading is its surface, so it gets no furigana (a meaning card does not show the reading).
 */
const itemTile = (item: Item, term: string): Tile => ({
  surface: term,
  base: term,
  reading: term,
  itemId: item.id,
});

const newItems = (cards: readonly TeachingCardData[]) => [
  ...new Map(cards.filter((c) => !c.refresher).map((c) => [c.item.id, c.item])).values(),
];

/** Product Spec section 6, FR-090: a teaching card's formation table; nothing when it has none. */
function Formation({ rows, lang }: { rows: TeachingCardFields['formation']; lang: string }) {
  const { t } = useTranslation();
  if (!rows || rows.length === 0) return null;
  return (
    <table>
      <caption>{t('player.formation')}</caption>
      <thead>
        <tr>
          <th scope="col">{t('player.wordType')}</th>
          <th scope="col">{t('player.form')}</th>
          <th scope="col">{t('player.example')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            <th scope="row">
              <MixedText text={row.wordType} lang={lang} />
            </th>
            <td lang={lang}>{row.form}</td>
            <td lang={lang}>{row.example}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * FR-130: the item's server clip plays when the card speaks what the clip speaks (a word's
 * reading, a kana, #315); any other spoken text (a kanji's reading) uses the device voice.
 */
function cardClip(card: TeachingCardData, spoken: string, plugin: LanguagePlugin) {
  return spoken !== '' && plugin.itemReading(card.item) === spoken
    ? ({ type: 'item', id: card.item.id } as const)
    : null;
}

/**
 * FR-262, FR-047: which of the answers the server kept were wrong in the end (as the player graded
 * them: the last try alone), so a resumed session still brings those exercises back.
 */
function missedAnswers(session: PlayerSession): number[] {
  const answers = savedAnswers(session);
  return session.exercises.flatMap((exercise, index) => {
    const answer = answers[index];
    if (!answer || !('attempts' in answer)) return [];
    const plugin = plugins.get(pluginOf(exercise) || ('plugin' in session ? session.plugin : ''));
    const last = { attempts: answer.attempts.slice(-1) };
    return gradeResponse(exercise, last, plugin).result === 'wrong' ? [index] : [];
  });
}

/** FR-139: how many cards and exercises ahead have their clips fetched. */
const PRELOAD_AHEAD = 2;

/** FR-139 (#454): the clips of the cards and exercises up next, the soonest first. */
function upcomingClips(
  { session, card, phase, queue }: PlayerState,
  plugin: LanguagePlugin | undefined,
): ClipOwner[] {
  if (!session || !plugin || !['intro', 'teaching', 'answering', 'feedback'].includes(phase)) {
    return [];
  }
  // A practice mode's cards (no section level) have no clips.
  const taught = 'teachingCards' in session && 'sectionLevel' in session ? session : null;
  const cards = taught?.teachingCards.slice(card, card + PRELOAD_AHEAD + 1) ?? [];
  const ofCards = cards.flatMap((c): (ClipOwner | null)[] => {
    const { spoken } = plugin.teachingCard(c.item, taught!.sectionLevel, {
      facet: c.facet,
      words: c.words,
    });
    return [
      cardClip(c, spoken, plugin),
      ...c.examples.map((e) => (e.sentenceId ? { type: 'sentence', id: e.sentenceId } : null)),
    ] as (ClipOwner | null)[];
  });
  const ofExercises = queue
    .slice(0, PRELOAD_AHEAD + 1)
    .flatMap((index): (ClipOwner | null | undefined)[] => {
      const exercise = session.exercises[index]!;
      const { audio, promptWord, pairs } = exercise.payload as {
        audio?: unknown;
        promptWord?: PromptWord;
        pairs?: { itemId?: number | null }[];
      };
      const items = [promptWord?.itemId, ...(pairs ?? []).map((pair) => pair.itemId)];
      return [
        audio ? audioOwner(audio) : null,
        ...items.map((id): ClipOwner | null => (id ? { type: 'item', id } : null)),
        exercise.answerClip,
      ];
    });
  return [...ofCards, ...ofExercises].filter((owner) => !!owner);
}

/** Product Spec sections 4 and 6: one new item, as the course's plugin shows it (FR-141). */
function TeachingCard(props: {
  card: TeachingCardData;
  plugin: LanguagePlugin;
  sectionLevel: string;
}) {
  const { t } = useTranslation();
  // Product Spec section 5: a kanji's meaning and reading cards each show their part (#237).
  const { term, reading, meaning, spoken, formation } = props.plugin.teachingCard(
    props.card.item,
    props.sectionLevel,
    { facet: props.card.facet, words: props.card.words },
  );
  const lang = props.plugin.code;
  const wordClip = cardClip(props.card, spoken, props.plugin);
  const exampleClip = (id: number | null): ClipOwner | null =>
    id === null ? null : { type: 'sentence', id };
  return (
    <Card>
      {/* The session has no targetLang; the plugin code is the language code (ja). */}
      <Term>
        <AnnotatedText plugin={props.plugin} tiles={[itemTile(props.card.item, term)]} />
      </Term>
      {props.card.strokeAnimation && (
        <Suspense fallback={null}>
          <StrokeCanvas itemKey={props.card.item.key} character={term} mode="animate" />
        </Suspense>
      )}
      <dl>
        {reading && (
          <div>
            <dt>{props.plugin.readingLabel ?? t('player.reading')}</dt>
            <dd lang={lang}>{reading}</dd>
          </div>
        )}
        {meaning && (
          <div>
            <dt>{t('player.meaning')}</dt>
            <dd>
              <MixedText text={meaning} lang={lang} />
            </dd>
          </div>
        )}
      </dl>
      <Formation rows={formation} lang={lang} />
      {props.card.words.length > 0 && (
        <section aria-labelledby={`words-${props.card.item.id}-${props.card.facet}`}>
          <h3 id={`words-${props.card.item.id}-${props.card.facet}`}>
            <MixedText text={t('player.wordsUsing', { term })} lang={lang} />
          </h3>
          <WordList>
            {props.card.words.map((word) => {
              const fields = props.plugin.teachingCard(word, props.sectionLevel);
              return (
                <li key={word.id}>
                  <AnnotatedText plugin={props.plugin} tiles={[itemTile(word, fields.term)]} />
                  {fields.reading && <span lang={lang}>{fields.reading}</span>}
                  {fields.meaning && <span>{fields.meaning}</span>}
                </li>
              );
            })}
          </WordList>
        </section>
      )}
      {spoken && (
        <Speakers>
          <SpeakerButton what="word" reading={spoken} owner={wordClip} />
          <SpeakerButton what="word" reading={spoken} owner={wordClip} slow />
        </Speakers>
      )}
      {props.card.examples.map((example, i) => (
        <div key={i}>
          <dl>
            <div>
              <dt>{t('player.example')}</dt>
              <dd lang={lang}>
                {example.tiles.length > 0 ? (
                  <AnnotatedText plugin={props.plugin} tiles={example.tiles} text={example.text} />
                ) : (
                  example.text
                )}
                <SentenceCredit credit={example.credit} side="sentence" />
              </dd>
              <dd>
                {example.translation}
                <SentenceCredit credit={example.credit} side="translation" />
              </dd>
            </div>
          </dl>
          <Speakers>
            <SpeakerButton
              what="example"
              reading={props.plugin.readingOf(example.tiles)}
              owner={exampleClip(example.sentenceId)}
            />
            <SpeakerButton
              what="example"
              reading={props.plugin.readingOf(example.tiles)}
              owner={exampleClip(example.sentenceId)}
              slow
            />
          </Speakers>
        </div>
      ))}
    </Card>
  );
}

/** FR-135: tells the player whether the device can speak, so it drops listening exercises. */
/** FR-134: until when this learner can't listen; kept across lessons and reloads, per user. */
const skipKey = (userId: number | undefined) => `manabi.listeningSkippedUntil.${userId ?? ''}`;
function storedSkip(key: string): number {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0; // Storage blocked: the skip lasts this page only.
  }
}

/**
 * FR-134, FR-135: tells the player whether the device has a voice and whether the learner can't
 * listen now, and offers "can't listen now" on a listening exercise (`offer`). The skip lasts 15
 * minutes; skipped exercises are no answers, so they cost no accuracy.
 */
function ListeningGate({
  dispatch,
  offer,
  userId,
}: {
  dispatch: Dispatch<PlayerAction>;
  offer: boolean;
  userId: number | undefined;
}) {
  const { t } = useTranslation();
  const { canSpeak } = useSpeech();
  const key = skipKey(userId);
  const [until, setUntil] = useState(() => storedSkip(key));
  useEffect(() => dispatch({ type: 'canSpeak', canSpeak }), [dispatch, canSpeak]);
  useEffect(() => {
    const left = until - Date.now();
    if (left <= 0) return;
    dispatch({ type: 'listeningOff', off: true });
    const timer = setTimeout(() => dispatch({ type: 'listeningOff', off: false }), left);
    return () => clearTimeout(timer);
  }, [dispatch, until]);
  if (!offer) return null;
  return (
    <SkipButton
      variant="quiet"
      type="button"
      onClick={() => {
        const next = Date.now() + LISTENING_SKIP_MS;
        try {
          localStorage.setItem(key, String(next));
        } catch {
          // Storage blocked: the skip lasts this page only.
        }
        setUntil(next);
      }}
    >
      {t('player.cantListen')}
    </SkipButton>
  );
}

/**
 * DR-12: an exercise's answer text, when its payload has one (typed, word bank, fill blank) and
 * it is in the course language. shortcut: a fill-blank speaks only the blank word, as `before`
 * and `after` have no stored readings; upgrade when they gain tiles.
 */
function answerText(payload: unknown): AnswerText | undefined {
  const { answer, accept, answerLanguage } = payload as {
    answer?: AnswerText;
    accept?: AnswerText[];
    answerLanguage?: string;
  };
  return answerLanguage === 'base' ? undefined : (answer ?? accept?.[0]);
}

/**
 * FR-046, FR-047, FR-168, Product Spec section 4: the full-screen lesson player. At
 * `/unit/:unitId/test-out` it plays the unit's test-out instead (FR-024), at
 * `/section/:sectionId/test-out` the section's (FR-259), and at
 * `/unit/:unitId/challenge` the unit's challenge (FR-057, FR-058).
 */
/**
 * FR-053's accuracy, computed here for a preview (FR-224), which records nothing: the whole
 * percentage of first-pass responses the shared grader counts right (near-misses count).
 */
function previewAccuracy(
  session: PlayerSession,
  responses: CompletionResponse[],
  plugin: LanguagePlugin,
) {
  // FR-134, FR-074: skipped exercises count neither way, as on the server.
  const answered = session.exercises.flatMap((exercise, i) => {
    const response = responses[i]!;
    return 'skipped' in response ? [] : [{ exercise, response }];
  });
  const right = answered.filter(({ exercise, response }) => {
    try {
      return gradeResponse(exercise, response, plugin).result !== 'wrong';
    } catch {
      return false;
    }
  }).length;
  return answered.length ? Math.round((100 * right) / answered.length) : 0;
}

/** What the session is: its intro's heading and the page's title. */
function sessionTitle(t: TFunction, session: PlayerSession, plugin?: LanguagePlugin): string {
  if ('drill' in session) {
    const term = plugin?.teachingCard(session.item, session.sectionLevel).term ?? '';
    return `${t('drill.title')} ${term}`;
  }
  if ('topic' in session) return t('topics.sessionTitle', { topic: session.topicTitle });
  if ('storyTitle' in session) return t('stories.sessionTitle', { story: session.storyTitle });
  if ('studyList' in session) return t('studyLists.sessionTitle', { name: session.studyListName });
  if ('component' in session) return t('components.sessionTitle', { component: session.component });
  if ('listening' in session) return t('listening.sessionTitle');
  if ('script' in session) return t('characterPractice.sessionTitle', { title: session.title });
  if ('practiceMode' in session) return session.modeTitle;
  if ('challenge' in session) return t('challenge.title', { unit: session.unitTitle });
  if ('unitId' in session) return t('testOut.title', { unit: session.unitTitle });
  if ('sectionId' in session) return t('testOut.title', { unit: session.sectionTitle });
  if ('lessonTitle' in session) return session.lessonTitle;
  return t('area.review');
}

/** FR-052, #369: one key per review exercise, so a retried save is applied once. */
const reviewAnswerKey = (sessionId: number, index: number) =>
  `review-session-${sessionId}-${index}`;
/** A review mixes courses, so each of its exercises names its own plugin. */
const pluginOf = (exercise: object) => (exercise as Partial<ReviewExercise>).plugin;
const unknownPlugin = (session: PlayerSession) =>
  ('plugin' in session ? [session.plugin] : session.exercises.map(pluginOf)).find(
    (id) => !plugins.has(id!),
  );

export default function LessonPlayerPage({
  preview = false,
  review = false,
  challenge = false,
  drill = false,
  topic = false,
  story = false,
  practice = false,
  studyList = false,
  component = false,
  listening = false,
  characters = false,
}: {
  preview?: boolean;
  /** FR-114: plays a review session at /review/session; each answer is saved as it is given. */
  review?: boolean;
  /** FR-057: plays the unit's challenge at /unit/:unitId/challenge. */
  challenge?: boolean;
  /** FR-094: plays a drill on the item at /drill/:itemKey; leaving goes back where it started. */
  drill?: boolean;
  /** FR-245: plays a topic session at /topic/:topicKey; leaving goes back where it started. */
  topic?: boolean;
  /** FR-253: plays a story's questions at /story/:storyKey; leaving goes back to the story. */
  story?: boolean;
  /** FR-246: plays a practice mode session at /practice/:courseId/:modeId; leaving goes back. */
  practice?: boolean;
  /** FR-250: plays a study list session at /study-list/:listId; leaving goes back. */
  studyList?: boolean;
  /** FR-248: plays a component session at /component/:courseId/:componentKey; leaving goes back. */
  component?: boolean;
  /** FR-254: plays a listening session at /listening/:courseId?levels=...; leaving goes back. */
  listening?: boolean;
  /** FR-252: plays a character practice session at /characters/:courseId/:script; leaving goes back. */
  characters?: boolean;
}) {
  const { t } = useTranslation();
  const api = useApi();
  const { user } = useSession();
  const {
    lessonId = '',
    unitId = '',
    sectionId = '',
    itemKey = '',
    topicKey = '',
    storyKey = '',
    courseId = '',
    modeId = '',
    listId = '',
    componentKey = '',
    script = '',
  } = useParams();
  const from = (useLocation().state as { from?: string } | null)?.from;
  // FR-249: the options picked on the Library page, for a practice mode with a picker.
  const search = useSearchParams()[0];
  const pickedOptions = search.get('options');
  const pickedLevels = search.get('levels');
  const [state, dispatch] = useReducer(lessonPlayerReducer, initialPlayerState);
  const { phase, session, error } = state;
  const celebrate = useCelebrate();
  // FR-165: no celebration covers a live exercise; they wait for the results (or for leaving).
  useHoldCelebrations(['loading', 'intro', 'teaching', 'answering', 'feedback'].includes(phase));
  const bodyRef = useRef<HTMLElement>(null);
  const actionRef = useRef<HTMLButtonElement>(null);

  // FR-245, FR-246: the topic or mode intro's beyond-the-path note, once dismissed, stays hidden.
  const [beyondDismissed, setBeyondDismissed] = useState(false);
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
  // FR-050: starting again within 24 hours (a test-out: an hour, FR-260) resumes the same server
  // session; leaving keeps it.
  useEffect(() => {
    let current = true;
    const params = { path: { id: unitId || lessonId } };
    const load: Promise<PlayerSession> = review
      ? api.POST('/api/v1/reviews/sessions', { body: {} })
      : drill
        ? api.POST('/api/v1/items/{key}/drill', { params: { path: { key: itemKey } }, body: {} })
        : topic
          ? api.POST('/api/v1/topics/{key}/session', {
              params: { path: { key: topicKey } },
              body: {},
            })
          : story
            ? api.POST('/api/v1/stories/{key}/session', {
                params: { path: { key: storyKey } },
                body: {},
              })
            : practice
              ? api.POST('/api/v1/courses/{id}/practice-modes/{mode}/session', {
                  params: { path: { id: courseId, mode: modeId } },
                  body: pickedOptions ? { options: pickedOptions.split(',') } : {},
                })
              : studyList
                ? api.POST('/api/v1/study-lists/{id}/practice', {
                    params: { path: { id: listId } },
                    body: {},
                  })
                : component
                  ? api.POST('/api/v1/courses/{id}/components/{component}/session', {
                      params: { path: { id: courseId, component: componentKey } },
                      body: {},
                    })
                  : listening
                    ? api.POST('/api/v1/courses/{id}/listening-session', {
                        params: { path: { id: courseId } },
                        body: { levels: pickedLevels?.split(',') ?? [] },
                      })
                    : characters
                      ? api.POST('/api/v1/courses/{id}/character-practice/{script}/session', {
                          params: { path: { id: courseId, script } },
                          body: {},
                        })
                      : preview
                        ? api.POST('/api/v1/authoring/lessons/{id}/preview', { params, body: {} })
                        : challenge
                          ? api.POST('/api/v1/units/{id}/challenge', { params, body: {} })
                          : unitId
                            ? api.POST('/api/v1/units/{id}/test-out', { params, body: {} })
                            : sectionId
                              ? api.POST('/api/v1/sections/{id}/test-out', {
                                  params: { path: { id: sectionId } },
                                  body: {},
                                })
                              : api.POST('/api/v1/lessons/{id}/sessions', { params, body: {} });
    load.then(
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
  }, [
    api,
    playing,
    lessonId,
    unitId,
    sectionId,
    itemKey,
    topicKey,
    storyKey,
    courseId,
    modeId,
    listId,
    pickedOptions,
    pickedLevels,
    componentKey,
    script,
    preview,
    review,
    challenge,
    drill,
    topic,
    story,
    practice,
    studyList,
    component,
    listening,
    characters,
  ]);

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

  // FR-260, FR-262 (#456, #477): each answer is kept on the server as soon as it is final, so a
  // refresh loses none (a review saves its answers itself, below). A save that fails is sent again
  // with the next answer; completion sends every answer anyway, so a failure never stops the
  // learner.
  const keptAnswers = useRef(new Set<string>());
  useEffect(() => {
    if (review || !session || !('id' in session)) return;
    const already = savedAnswers(session);
    const path = isTestOut(session)
      ? '/api/v1/test-out-sessions/{id}/answers/{index}'
      : '/api/v1/lesson-sessions/{id}/answers/{index}';
    responses.forEach((body, index) => {
      // The session is in the key: a lesson's next round plays in the same page (FR-257).
      const key = `${session.id}/${index}`;
      if (!body || already[index] || keptAnswers.current.has(key)) return;
      keptAnswers.current.add(key);
      api
        .PUT(path, { params: { path: { id: String(session.id), index } }, body })
        .catch(() => keptAnswers.current.delete(key));
    });
  }, [api, review, session, responses]);

  const exerciseIndex = state.queue[0];
  const exercise = exerciseIndex === undefined ? undefined : session?.exercises[exerciseIndex];
  const pluginId =
    (exercise && pluginOf(exercise)) || (session && 'plugin' in session ? session.plugin : '');
  const plugin = pluginId ? plugins.get(pluginId) : undefined;

  // FR-114, FR-117: a review answer is saved as soon as it is final; the server grades it again
  // and says whether the exercise comes back at the end. The ref keeps StrictMode from posting twice.
  const [tally, setTally] = useState({ first: 0, right: 0, xp: 0 });
  const [savedAt, setSavedAt] = useState(-1); // the step whose answer the server has
  const [saveTry, setSaveTry] = useState(0);
  const savedStep = useRef<string | null>(null);
  // FR-165: a review's unlocks wait for the end of the session (or leaving it), so a celebration
  // never interrupts answering.
  const reviewUnlocks = useRef<UnlockedAchievement[]>([]);
  const reviewOver = review && (phase === 'completing' || phase === 'results');
  useEffect(() => {
    const flush = () => {
      celebrate(reviewUnlocks.current);
      reviewUnlocks.current = [];
    };
    if (reviewOver) flush();
    return flush;
  }, [reviewOver, celebrate]);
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
    const key = `${state.step}:${saveTry}`;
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
          setSavedAt(state.step);
          reviewUnlocks.current.push(...result.achievements);
          const retry = 'retry' in exercise && exercise.retry;
          setTally((t) => ({
            first: t.first + (retry ? 0 : 1),
            right: t.right + (!retry && result.correct ? 1 : 0),
            xp: t.xp + result.xpEarned,
          }));
          if (result.retryIndex !== null) {
            dispatch({
              type: 'retryQueued',
              exercise: { ...(exercise as ReviewExercise), correct: null, retry: true },
            });
          }
        },
        (err: unknown) => {
          dispatch({ type: 'failed', error: err });
        },
      );
  }, [api, review, phase, state.step, saveTry]);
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

  usePreloadedClips(upcomingClips(state, plugin));

  const onAnswer = useCallback((answer: unknown) => dispatch({ type: 'answered', answer }), []);

  // Focus management: a new screen focuses its content, feedback focuses Continue.
  useEffect(() => {
    if (phase === 'feedback') actionRef.current?.focus();
    else bodyRef.current?.focus();
  }, [phase, state.step, state.card]);

  function act() {
    if (review && phase === 'completing') {
      // A failed last skip save: the skip effect sends it again on the next saveTry.
      setSaveTry((n) => n + 1);
      return dispatch({ type: 'failed', error: null });
    }
    if (review && phase === 'feedback' && (savedAt !== state.step || error)) {
      // Continue waits for the save; after a failed save it tries again.
      if (error) {
        savedStep.current = null;
        setSaveTry((n) => n + 1);
        dispatch({ type: 'failed', error: null });
      }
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
  } else if (phase === 'intro' && review && session) {
    content = (
      <>
        <h1>{heading}</h1>
        <p>{t('review.intro', { count: state.queue.length })}</p>
      </>
    );
    actionLabel = t('player.start');
  } else if (phase === 'intro' && session && 'drill' in session && plugin) {
    // Owner decision on #76: nothing is locked; an item beyond the learner's path says so here,
    // once per drill, and its teaching card comes first.
    content = (
      <>
        <h1>
          {t('drill.title')}{' '}
          <span lang={plugin.code}>
            <AnnotatedText
              plugin={plugin}
              tiles={[
                itemTile(
                  session.item,
                  plugin.teachingCard(session.item, session.sectionLevel).term,
                ),
              ]}
            />
          </span>
        </h1>
        <p>{t('drill.intro', { count: session.exercises.length })}</p>
        {session.beyond && (
          <p role="note">
            {t('drill.beyond', { level: session.beyond.levelCode, unit: session.beyond.unitTitle })}
          </p>
        )}
      </>
    );
    actionLabel = t('player.start');
  } else if (phase === 'intro' && session && 'topic' in session) {
    // Owner decision on #288: nothing is locked; once per session, a dismissible note says
    // when the session has words beyond the learner's path. Their teaching cards come first.
    content = (
      <>
        <h1>{heading}</h1>
        <p>{t('topics.intro', { count: session.exercises.length })}</p>
        {session.beyond && !beyondDismissed && (
          <p role="note">
            {t('topics.beyond', {
              level: session.beyond.levelCode,
              unit: session.beyond.unitTitle,
            })}{' '}
            <Button type="button" variant="quiet" onClick={() => setBeyondDismissed(true)}>
              {t('topics.dismiss')}
            </Button>
          </p>
        )}
      </>
    );
    actionLabel = t('player.start');
  } else if (phase === 'intro' && session && 'storyTitle' in session) {
    // FR-253: nothing to teach first; the beyond note was shown on the story itself.
    content = (
      <>
        <h1>{heading}</h1>
        <p>{t('stories.intro', { count: session.exercises.length })}</p>
      </>
    );
    actionLabel = t('player.start');
  } else if (phase === 'intro' && session && 'studyList' in session) {
    // FR-250, owner decision on #293: only learned items, so no teaching cards and no note.
    content = (
      <>
        <h1>{heading}</h1>
        <p>{t('studyLists.intro', { count: session.exercises.length })}</p>
      </>
    );
    actionLabel = t('player.start');
  } else if (phase === 'intro' && session && 'component' in session) {
    // FR-248, owner decision on #294: as a topic session's intro, for a component's family.
    content = (
      <>
        <h1>{heading}</h1>
        <p>{t('components.intro', { count: session.exercises.length })}</p>
        {session.beyond && !beyondDismissed && (
          <p role="note">
            {t('components.beyond', {
              level: session.beyond.levelCode,
              unit: session.beyond.unitTitle,
            })}{' '}
            <Button type="button" variant="quiet" onClick={() => setBeyondDismissed(true)}>
              {t('components.dismiss')}
            </Button>
          </p>
        )}
      </>
    );
    actionLabel = t('player.start');
  } else if (phase === 'intro' && session && 'listening' in session) {
    // FR-254, owner decision on #295: as a topic session's intro; the Japanese stays hidden
    // until each answer, and words not learned yet get their teaching card first.
    content = (
      <>
        <h1>{heading}</h1>
        <p>{t('listening.intro', { count: session.exercises.length })}</p>
        {session.beyond && !beyondDismissed && (
          <p role="note">
            {t('listening.beyond', {
              level: session.beyond.levelCode,
              unit: session.beyond.unitTitle,
            })}{' '}
            <Button type="button" variant="quiet" onClick={() => setBeyondDismissed(true)}>
              {t('listening.dismiss')}
            </Button>
          </p>
        )}
      </>
    );
    actionLabel = t('player.start');
  } else if (phase === 'intro' && session && 'script' in session) {
    // FR-252: only learned characters, so no teaching cards and no beyond note. The title is the
    // plugin's, as given.
    content = (
      <>
        <h1>{heading}</h1>
        <p>{t('characterPractice.intro', { count: session.exercises.length })}</p>
      </>
    );
    actionLabel = t('player.start');
  } else if (phase === 'intro' && session && 'practiceMode' in session) {
    // FR-246, owner decision on #290: nothing is locked; once per session, a dismissible note
    // says when the path recommends the mode further on. The title is the plugin's, as given.
    content = (
      <>
        <h1>{heading}</h1>
        <p>{t('practiceModes.intro', { count: session.exercises.length })}</p>
        {session.beyond && !beyondDismissed && (
          <p role="note">
            {t('practiceModes.beyond', {
              level: session.beyond.levelCode,
              unit: session.beyond.unitTitle,
            })}{' '}
            <Button type="button" variant="quiet" onClick={() => setBeyondDismissed(true)}>
              {t('practiceModes.dismiss')}
            </Button>
          </p>
        )}
      </>
    );
    actionLabel = t('player.start');
  } else if (phase === 'intro' && session && 'challenge' in session) {
    content = (
      <>
        <h1>{heading}</h1>
        <p>{t('challenge.intro', { count: session.exercises.length })}</p>
      </>
    );
    actionLabel = t('player.start');
  } else if (phase === 'intro' && session && 'unitId' in session) {
    // FR-024: a test-out names its unit, length and pass mark.
    content = (
      <>
        <h1>{heading}</h1>
        <p>
          {t('testOut.intro', { count: session.exercises.length, pass: TEST_OUT_PASS_ACCURACY })}
        </p>
      </>
    );
    actionLabel = t('player.start');
  } else if (phase === 'intro' && session && 'sectionId' in session) {
    // FR-259: a section test-out also says how many units it covers.
    content = (
      <>
        <h1>{heading}</h1>
        <p>
          {t('testOut.sectionIntro', {
            count: session.unitIds.length,
            exercises: session.exercises.length,
            pass: TEST_OUT_PASS_ACCURACY,
          })}
        </p>
      </>
    );
    actionLabel = t('player.start');
  } else if (phase === 'intro' && session && 'lessonTitle' in session && plugin) {
    // Product Spec section 4: the lesson's title, type and the items it will teach (a kanji has
    // two cards, one item).
    const items = newItems(session.teachingCards);
    // FR-041 (#256): refreshers are not taught, so the intro only counts them.
    const refreshers = new Set(
      session.teachingCards.filter((c) => c.refresher).map((c) => c.item.id),
    ).size;
    const LessonIcon = lessonIcons[session.lessonType];
    content = (
      <Intro>
        <span aria-hidden="true">
          <LessonIcon size={44} />
        </span>
        <h1>{heading}</h1>
        <p>{t(`learn.lessonType.${session.lessonType}`)}</p>
        {/* FR-257: which of the lesson's rounds this is; the later ones only practise. */}
        {'rounds' in session && (session.rounds ?? 1) > 1 && (
          <>
            <p>{t('player.round', { round: session.round, total: session.rounds })}</p>
            {items.length === 0 && (
              <p>{t('player.introPractice', { count: session.exercises.length })}</p>
            )}
          </>
        )}
        {/* A listening or unit review lesson teaches no new items. */}
        {items.length > 0 && (
          <>
            <p>{t('player.intro', { count: items.length })}</p>
            <ul lang={plugin.code}>
              {items.map((item) => (
                <li key={item.id}>
                  <AnnotatedText
                    plugin={plugin}
                    tiles={[itemTile(item, plugin.teachingCard(item, session.sectionLevel).term)]}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
        {refreshers > 0 && <p>{t('player.introRefreshers', { count: refreshers })}</p>}
      </Intro>
    );
    actionLabel = t('player.start');
  } else if (phase === 'teaching' && session && 'practiceMode' in session && plugin) {
    // FR-246, FR-041: a card the plugin made for a mode beyond the learner's path (FR-249: or for
    // a picked option not learned yet), as given.
    const card = session.teachingCards[state.card]!;
    content = (
      <>
        <h1>{t('player.newItem', { n: state.card + 1, total: session.teachingCards.length })}</h1>
        <Card>
          {/* FR-267: a saying shows the readings of its words, and they can be tapped. */}
          {card.termTiles ? (
            <Phrase lang={plugin.code}>
              <AnnotatedText plugin={plugin} text={card.term} tiles={card.termTiles} />
            </Phrase>
          ) : (
            <Term lang={plugin.code}>{card.term}</Term>
          )}
          <dl>
            {card.reading && (
              <div>
                <dt>{plugin.readingLabel ?? t('player.reading')}</dt>
                <dd lang={plugin.code}>{card.reading}</dd>
              </div>
            )}
            {card.meaning && (
              <div>
                <dt>{t('player.meaning')}</dt>
                <dd>
                  <MixedText text={card.meaning} lang={plugin.code} />
                </dd>
              </div>
            )}
            {card.details?.map(({ label, text, target }) => (
              <div key={label}>
                <dt>{label}</dt>
                {target && (
                  <Example lang={plugin.code}>
                    <AnnotatedText plugin={plugin} text={target.text} tiles={target.tiles} />
                  </Example>
                )}
                <dd>
                  <MixedText text={text} lang={plugin.code} />
                </dd>
              </div>
            ))}
          </dl>
          {/* FR-249: a conjugation form's rules. */}
          <Formation rows={card.formation} lang={plugin.code} />
          {card.spoken && (
            <Speakers>
              <SpeakerButton what="word" reading={card.spoken} owner={null} />
              <SpeakerButton what="word" reading={card.spoken} owner={null} slow />
            </Speakers>
          )}
        </Card>
      </>
    );
  } else if (
    phase === 'teaching' &&
    session &&
    'teachingCards' in session &&
    // A practice mode session (FR-246) has no section level; its cards are handled above.
    'sectionLevel' in session &&
    plugin
  ) {
    const cards = session.teachingCards;
    const card = cards[state.card]!;
    // A reading card comes back to an item already introduced; its heading says so.
    const n = newItems(cards.slice(0, state.card + 1)).length;
    const total = newItems(cards).length;
    content = (
      <>
        <h1>
          {card.refresher ? (
            // FR-041 (#256): an item from an earlier lesson, shown again as a review.
            <>
              {t('player.refresher')}{' '}
              <span lang={plugin.code}>
                {plugin.teachingCard(card.item, session.sectionLevel).term}
              </span>
            </>
          ) : card.facet === 'reading' ? (
            <>
              {t('player.readingOf')}{' '}
              <span lang={plugin.code}>
                {plugin.teachingCard(card.item, session.sectionLevel).term}
              </span>
            </>
          ) : (
            t('player.newItem', { n, total })
          )}
        </h1>
        <TeachingCard
          // A fresh card each time, so its stroke animation and audio start over.
          key={state.card}
          card={card}
          plugin={plugin}
          sectionLevel={session.sectionLevel}
        />
      </>
    );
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
  // FR-260, FR-262: a resumed session says how far the learner had come.
  const answered = session ? Object.keys(savedAnswers(session)).length : 0;
  if (phase === 'intro' && !error && session && answered > 0) {
    content = (
      <>
        {content}
        <p role="note">
          {t('player.resumed', { count: answered, total: session.exercises.length })}
        </p>
      </>
    );
    actionLabel = t('player.resume');
  }
  if (review && phase === 'feedback' && error) {
    actionLabel = t('player.retry');
  } else if (review && phase === 'completing' && error) {
    // A last skip that failed to save: show why, and Retry sends it again.
    content = <p role="alert">{apiErrorMessage(t, error)}</p>;
    actionLabel = t('player.retry');
  } else if (review && phase === 'completing') {
    // FR-114: every answer is already saved; this only summarises the session.
    content = (
      <Saved>
        <Confetti />
        <h1>{t('review.done')}</h1>
        <Stats>
          <Stat kind="xp">{t('results.xpEarned', { count: tally.xp })}</Stat>
          <Stat kind="accuracy">
            {t('player.accuracy', {
              accuracy: Math.round((100 * tally.right) / Math.max(1, tally.first)),
            })}
          </Stat>
        </Stats>
      </Saved>
    );
  } else if (phase === 'completing') {
    content = error ? (
      <p role="alert">{apiErrorMessage(t, error)}</p>
    ) : (
      <p role="status">{t('player.saving')}</p>
    );
    actionLabel = t('player.retry');
  } else if (phase === 'results' && state.completion) {
    const { completion } = state;
    content = (
      <Saved>
        {(!('passed' in completion) || completion.passed) && <Confetti />}
        <h1>
          {'passed' in completion
            ? t(
                !completion.passed
                  ? 'testOut.failed'
                  : 'sectionId' in completion
                    ? 'testOut.sectionPassed'
                    : 'testOut.passed',
                { pass: TEST_OUT_PASS_ACCURACY },
              )
            : 'unitId' in completion
              ? t('challenge.done')
              : 'itemKey' in completion ||
                  'topicKey' in completion ||
                  'storyKey' in completion ||
                  'modeId' in completion ||
                  'studyListId' in completion ||
                  'component' in completion ||
                  'listening' in completion ||
                  'script' in completion
                ? t('drill.done')
                : roundsLeft && 'roundsDone' in completion
                  ? t('player.roundDone', {
                      round: completion.roundsDone,
                      total: completion.rounds,
                    })
                  : t('area.lesson')}
        </h1>
        {/* FR-257: the lesson is complete, and the next one open, only after its last round. */}
        {roundsLeft > 0 && <p>{t('player.roundsLeft', { count: roundsLeft })}</p>}
        <Stats>
          {'xpEarned' in completion && (
            <Stat kind="xp">{t('results.xpEarned', { count: completion.xpEarned })}</Stat>
          )}
          <Stat kind="accuracy">{t('player.accuracy', { accuracy: completion.accuracy })}</Stat>
        </Stats>
        {'xpEarned' in completion ? (
          <LessonResults
            totalXp={completion.totalXp}
            // FR-250: a lesson's taught items, each with "Add to list".
            taught={
              session && 'lessonTitle' in session && plugin
                ? newItems(session.teachingCards).map((item) => ({
                    key: item.key,
                    term: plugin.teachingCard(item, session.sectionLevel).term,
                  }))
                : []
            }
            lang={plugin?.code}
          />
        ) : (
          <p>{t('lessonEditor.previewNote')}</p>
        )}
      </Saved>
    );
  }

  const total = session?.exercises.length ?? 0;
  const exit = review
    ? '/review'
    : preview
      ? `/authoring/lessons/${lessonId}`
      : drill
        ? (from ?? '/library')
        : topic
          ? (from ?? '/library/topics')
          : story
            ? `/library/stories/${encodeURIComponent(storyKey)}`
            : practice
              ? (from ?? '/library')
              : studyList
                ? (from ?? '/library/lists')
                : component
                  ? (from ?? '/library/components')
                  : listening
                    ? (from ?? '/library')
                    : characters
                      ? (from ?? '/library/kanji')
                      : '/learn';
  const showAction =
    ['intro', 'teaching', 'answering', 'feedback'].includes(phase) ||
    (phase === 'completing' && !!error);
  const actionDisabled =
    (phase === 'answering' && state.answer === undefined) ||
    (review && phase === 'feedback' && savedAt !== state.step && !error);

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

  // FR-135: hear the answer after feedback; choice exercises have no tiles, so no button yet.
  const answer = phase === 'feedback' && exercise ? answerText(exercise.payload) : undefined;
  // Some exercise types' `answer` is plain text, with no tiles.
  const answerReading = answer && plugin ? plugin.readingOf(answer.tiles ?? []) : '';
  // FR-093 (#76): once answered, the answer's words are tappable: its tiles, or a choice's
  // options in the course language, each one item. Before, nothing of it is.
  const choice =
    phase === 'feedback' && exercise?.type === 'choice'
      ? (exercise.payload as ChoicePayload)
      : undefined;
  const optionTiles = (choice?.options ?? []).flatMap(({ text, itemId }) => {
    const tile = { surface: text, base: text, reading: text, itemId };
    return itemId && plugin && plugin.lookupKeys([tile]).length > 0 ? [tile] : [];
  });

  return (
    <SpeechProvider locale={plugin?.ttsVoice.locale ?? ''}>
      {/* WCAG 3.1.2: the player is outside the app's layout, so it says whose words these are. */}
      <ActivePluginContext.Provider value={plugin ?? null}>
        {/* FR-093: a word card's library link would abandon the session. */}
        <LibraryLinksContext.Provider value={false}>
          <Screen onKeyDown={onKeyDown}>
            {title && <PageTitle title={title} lang={plugin?.code} />}
            <Top>
              <Close to={exit} replace={story} aria-label={t('player.close')}>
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
              <Said>
                {answer?.tiles?.length && plugin ? (
                  <p>
                    {t('player.answerWords')}{' '}
                    <AnnotatedText plugin={plugin} tiles={answer.tiles} text={answer.text} />
                  </p>
                ) : optionTiles.length > 0 && plugin ? (
                  <p>
                    {t('player.optionWords')}{' '}
                    {optionTiles.map((tile) => (
                      <Fragment key={tile.itemId}>
                        <AnnotatedText plugin={plugin} tiles={[tile]} />{' '}
                      </Fragment>
                    ))}
                  </p>
                ) : null}
                {answerReading && (
                  <Speakers>
                    {/* FR-130 (#276): the answer's server clip, when one says it. */}
                    <SpeakerButton
                      what="answer"
                      reading={answerReading}
                      owner={exercise?.answerClip}
                    />
                    <SpeakerButton
                      what="answer"
                      reading={answerReading}
                      owner={exercise?.answerClip}
                      slow
                    />
                  </Speakers>
                )}
              </Said>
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
                <DoneLink to={exit} replace={story}>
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
