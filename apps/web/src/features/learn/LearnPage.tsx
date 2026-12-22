import { useEffect, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { useTheme } from '@emotion/react';
import type { Theme } from '@emotion/react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { CoursePath, LessonState, LessonType, ReviewSummary } from '@manabi/core';
import {
  currentSectionId,
  shownSectionId,
  usePathSection,
  usePathSectionDispatch,
} from '../../state/pathSection';
import { useApi, useSession, useSessionDispatch } from '../../state/session';
import { readableOn, tapTarget } from '../../theme';
import { Button } from '../../ui';
import { apiErrorMessage } from '../auth/ui';
import { BoosterChip } from './BoosterChip';
import { CoursePathProvider, useCoursePath, useCoursePathDispatch } from './coursePath';

type PathSection = CoursePath['sections'][number];
type PathUnit = PathSection['units'][number];
type PathLesson = PathUnit['lessons'][number];

// NFR-31: state is carried by an icon and the accessible label, never by color alone.
export const stateIcons: Record<LessonState, string> = {
  locked: '🔒',
  available: '★',
  completed: '✓',
};

// Product Spec sections 3 and 10: each lesson type keeps its color; kana takes the section's.
function lessonColor(theme: Theme, type: LessonType, sectionColor: string): string {
  if (type === 'kana') return sectionColor;
  if (type === 'unit_review') return theme.lessonColors.review;
  return theme.lessonColors[type];
}

// Winding path: horizontal offsets in node widths, repeating.
const winding = [0, 0.6, 1, 0.6, 0, -0.6, -1, -0.6];

const Header = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(3)};
  margin-bottom: ${({ theme }) => theme.spacing(4)};
  h1 {
    margin: 0;
    font-size: ${({ theme }) => theme.fontSizes.title};
  }
  select {
    ${({ theme }) => tapTarget(theme)};
    padding: 0 ${({ theme }) => theme.spacing(2)};
    border-radius: ${({ theme }) => theme.radii.small};
    border: 1px solid ${({ theme }) => theme.colors.border};
    background: ${({ theme }) => theme.colors.surface};
    color: ${({ theme }) => theme.colors.text};
    font-size: ${({ theme }) => theme.fontSizes.body};
  }
`;

const Available = styled.section`
  margin-bottom: ${({ theme }) => theme.spacing(4)};
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: ${({ theme }) => theme.spacing(2)};
  }
  button {
    ${({ theme }) => tapTarget(theme)};
    padding: 0 ${({ theme }) => theme.spacing(3)};
    border-radius: ${({ theme }) => theme.radii.small};
    border: 1px solid ${({ theme }) => theme.colors.border};
    background: ${({ theme }) => theme.colors.surface};
    color: ${({ theme }) => theme.colors.text};
    font-size: ${({ theme }) => theme.fontSizes.body};
  }
`;

const Stats = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(4)};
  margin: 0 0 ${({ theme }) => theme.spacing(4)};
  flex-wrap: wrap;
  button {
    ${({ theme }) => tapTarget(theme)};
    margin-right: ${({ theme }) => theme.spacing(2)};
    padding: 0 ${({ theme }) => theme.spacing(3)};
    border-radius: ${({ theme }) => theme.radii.small};
    border: 1px solid ${({ theme }) => theme.colors.border};
    background: ${({ theme }) => theme.colors.surface};
    color: ${({ theme }) => theme.colors.text};
    font-size: ${({ theme }) => theme.fontSizes.body};
  }
  svg {
    display: block;
  }
  .ring-track {
    stroke: ${({ theme }) => theme.colors.border};
  }
  .ring-fill {
    stroke: ${({ theme }) => theme.colors.primary};
  }
`;

const Path = styled.div`
  max-width: 560px;
  margin: 0 auto;
`;

const Band = styled.section<{ bandColor: string }>`
  margin-bottom: ${({ theme }) => theme.spacing(4)};
  > h2 {
    margin: 0;
    font-size: ${({ theme }) => theme.fontSizes.body};
  }
  // FR-258: the band is the button that opens and closes its section.
  > h2 > button {
    ${({ theme }) => tapTarget(theme)};
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: ${({ theme }) => theme.spacing(3)};
    width: 100%;
    padding: ${({ theme }) => theme.spacing(3)} ${({ theme }) => theme.spacing(4)};
    border: 0;
    border-radius: ${({ theme }) => theme.radii.medium};
    background: ${({ bandColor }) => bandColor};
    color: ${({ bandColor }) => readableOn(bandColor, '#ffffff', '#000000')};
    font: inherit;
    text-align: start;
    cursor: pointer;
  }
  > div {
    padding-top: ${({ theme }) => theme.spacing(4)};
  }
  h3 {
    text-align: center;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: ${({ theme }) => theme.spacing(3)};
  }
`;

// FR-024, FR-259: a unit's or section's test-out, under its title.
const TestOut = styled(Button.withComponent(Link))`
  display: flex;
  width: fit-content;
  margin: 0 auto ${({ theme }) => theme.spacing(3)};
  padding: 0 ${({ theme }) => theme.spacing(3)};
  font-size: ${({ theme }) => theme.fontSizes.small};
`;

const Node = styled.button<{ nodeColor: string; windOffset: number; lessonState: LessonState }>`
  ${({ theme }) => tapTarget(theme)};
  width: 64px;
  height: 64px;
  border-radius: 50%;
  transform: translateX(${({ windOffset }) => windOffset * 64}px);
  border: 4px solid ${({ nodeColor }) => nodeColor};
  background: ${({ nodeColor, lessonState, theme }) =>
    lessonState === 'locked' ? theme.colors.surface : nodeColor};
  // WCAG 1.4.11: the state icon is the NFR-31 cue, so it needs 3:1 on the lesson color.
  color: ${({ nodeColor, lessonState, theme }) =>
    lessonState === 'locked'
      ? theme.colors.textMuted
      : readableOn(
          nodeColor,
          '#ffffff',
          theme.mode === 'light' ? theme.colors.text : theme.colors.background,
        )};
  opacity: ${({ lessonState }) => (lessonState === 'locked' ? 0.6 : 1)};
  font-size: ${({ theme }) => theme.fontSizes.title};
  cursor: ${({ lessonState }) => (lessonState === 'locked' ? 'not-allowed' : 'pointer')};
  box-shadow: 0 4px 0 rgba(0, 0, 0, 0.2);
  &:active:not(:disabled) {
    transform: translate(${({ windOffset }) => windOffset * 64}px, 3px);
    box-shadow: 0 1px 0 rgba(0, 0, 0, 0.2);
  }
`;

// FR-257: the rounds done, under the lesson's node; the node's label says the same.
const Rounds = styled.span<{ windOffset: number }>`
  display: block;
  margin-top: ${({ theme }) => theme.spacing(1)};
  transform: translateX(${({ windOffset }) => windOffset * 64}px);
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizes.small};
  text-align: center;
`;

function LessonNode(props: { lesson: PathLesson; color: string; offset: number }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { lesson } = props;
  // FR-257: an open lesson of several rounds says how many are done.
  const showRounds = lesson.state === 'available' && lesson.rounds > 1;
  const rounds = { done: lesson.roundsDone, total: lesson.rounds };
  const label = t('learn.lessonLabel', {
    title: lesson.title,
    type: t(`learn.lessonType.${lesson.type}`),
    state: t(`learn.state.${lesson.state}`),
  });
  return (
    <li>
      <Node
        type="button"
        nodeColor={props.color}
        windOffset={props.offset}
        lessonState={lesson.state}
        disabled={lesson.state === 'locked'}
        data-state={lesson.state}
        aria-label={showRounds ? `${label}, ${t('learn.rounds', rounds)}` : label}
        // Product Spec section 3: an open lesson starts at its intro in the lesson player.
        onClick={() => navigate(`/lesson/${lesson.id}`)}
      >
        <span aria-hidden="true">{stateIcons[lesson.state]}</span>
      </Node>
      {showRounds && (
        <Rounds aria-hidden="true" windOffset={props.offset}>
          {t('learn.roundsShort', rounds)}
        </Rounds>
      )}
    </li>
  );
}

/**
 * FR-057: a completed unit's optional challenge, after its last lesson (the unit review). It
 * shows only when the path offers it, and is marked done once completed; it unlocks nothing.
 */
function ChallengeNode(props: { unit: PathUnit; offset: number }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const navigate = useNavigate();
  const state = props.unit.challengeCompleted ? 'completed' : 'available';
  return (
    <li>
      <Node
        type="button"
        nodeColor={theme.colors.primary}
        windOffset={props.offset}
        lessonState={state}
        data-state={state}
        aria-label={t('learn.challengeLabel', {
          title: props.unit.title,
          state: t(`learn.state.${state}`),
        })}
        onClick={() => navigate(`/unit/${props.unit.id}/challenge`)}
      >
        <span aria-hidden="true">
          {props.unit.challengeCompleted ? stateIcons.completed : '⚡'}
        </span>
      </Node>
    </li>
  );
}

function CourseHeader() {
  const { t } = useTranslation();
  const api = useApi();
  const dispatch = useCoursePathDispatch();
  const { user } = useSession();
  const sessionDispatch = useSessionDispatch();
  const { courses, activeId, path } = useCoursePath();
  const enrolled = courses?.filter((c) => c.enrolled) ?? [];
  const available = courses?.filter((c) => !c.enrolled && c.status === 'published') ?? [];

  // FR-023: enrolling enrolls in a new course; in an enrolled one it only makes it the active one.
  async function switchTo(courseId: number) {
    try {
      await api.POST('/api/v1/courses/{id}/enroll', {
        params: { path: { id: String(courseId) } },
        body: {},
      });
      dispatch({ type: 'activated', courseId });
      // The server set settings.activeCourseId; the session copy drives the course's features.
      if (user) {
        sessionDispatch({
          type: 'signedIn',
          user: { ...user, settings: { ...user.settings, activeCourseId: courseId } },
        });
      }
    } catch (error) {
      dispatch({ type: 'failed', error });
    }
  }

  return (
    <>
      <Header>
        <h1>{path?.course.title ?? t('area.learn')}</h1>
        {enrolled.length > 1 && (
          <select
            aria-label={t('learn.course')}
            value={activeId ?? ''}
            onChange={(e) => void switchTo(Number(e.target.value))}
          >
            {enrolled.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        )}
      </Header>
      {available.length > 0 && (
        <Available aria-labelledby="available-courses">
          <h2 id="available-courses">{t('learn.availableCourses')}</h2>
          <ul>
            {available.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => void switchTo(c.id)}>
                  {t('learn.enroll', { title: c.title })}
                </button>
              </li>
            ))}
          </ul>
        </Available>
      )}
    </>
  );
}

const icons = { streak: '🔥', freeze: '🧊' };
const RING_RADIUS = 24;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** FR-161, FR-163, FR-164: the daily goal ring, the streak flame and the freezes held. */
function DailyStats() {
  const { t } = useTranslation();
  const api = useApi();
  const dispatch = useCoursePathDispatch();
  const { stats } = useCoursePath();
  if (!stats) return null;

  // FR-164: the learner chooses whether to spend freezes; no resets the streak.
  async function choose(spend: boolean) {
    try {
      dispatch({
        type: 'statsLoaded',
        stats: await api.POST('/api/v1/me/streak/freezes', { body: { spend } }),
      });
    } catch (error) {
      dispatch({ type: 'failed', error });
    }
  }
  const done = Math.min(stats.todayXp, stats.dailyGoal);
  return (
    <Stats>
      {/* NFR-31: the numbers are text, not only the ring's fill. */}
      <div
        role="progressbar"
        aria-label={t('learn.dailyGoal')}
        aria-valuemin={0}
        aria-valuemax={stats.dailyGoal}
        aria-valuenow={done}
        aria-valuetext={t('learn.dailyGoalValue', { xp: stats.todayXp, goal: stats.dailyGoal })}
      >
        <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
          <g fill="none" strokeWidth="6" transform="rotate(-90 28 28)">
            <circle className="ring-track" cx="28" cy="28" r={RING_RADIUS} />
            <circle
              className="ring-fill"
              data-testid="goal-ring-fill"
              cx="28"
              cy="28"
              r={RING_RADIUS}
              strokeLinecap="round"
              strokeDasharray={RING_LENGTH}
              strokeDashoffset={RING_LENGTH * (1 - done / stats.dailyGoal)}
            />
          </g>
        </svg>
      </div>
      <span>{t('learn.dailyGoalValue', { xp: stats.todayXp, goal: stats.dailyGoal })}</span>
      <span aria-label={t('learn.streak', { count: stats.currentStreak })}>
        <span aria-hidden="true">{`${icons.streak} ${stats.currentStreak}`}</span>
      </span>
      <span aria-label={t('learn.freezes', { count: stats.freezes })}>
        <span aria-hidden="true">{`${icons.freeze} ${stats.freezes}`}</span>
      </span>
      <BoosterChip booster={stats.booster} />
      {stats.pendingFreezeSpend && (
        <div role="group" aria-label={t('learn.freezeOffer')}>
          <p>
            {t('learn.freezePrompt', {
              count: stats.pendingFreezeSpend.days,
              streak: stats.currentStreak,
            })}
          </p>
          <button type="button" onClick={() => void choose(true)}>
            {t('learn.yes')}
          </button>
          <button type="button" onClick={() => void choose(false)}>
            {t('learn.no')}
          </button>
        </div>
      )}
    </Stats>
  );
}

/**
 * FR-115, FR-168, Product Spec section 7: notices from the review summary. More than 150 due
 * suggests reviewing first; today's new-item cap reached says so. Neither blocks a lesson.
 */
function DailyNotices() {
  const { t } = useTranslation();
  const api = useApi();
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  useEffect(() => {
    let current = true;
    // A failure only leaves the notices out; it must not hide the path.
    api.GET('/api/v1/reviews/summary').then(
      (loaded) => current && setSummary(loaded),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [api]);
  if (!summary) return null;
  return (
    <>
      {summary.reviewFirst && (
        <p role="status">
          {t('review.reviewFirst', { count: summary.dueNow })}{' '}
          <Link to="/review">{t('review.goReview')}</Link>
        </p>
      )}
      {summary.newItemCapReached && <p role="status">{t('review.newItemCapReached')}</p>}
    </>
  );
}

/** FR-020, FR-258: one section, its band and, while it is the shown one, its units. */
function SectionBand(props: {
  section: PathSection;
  color: string;
  shown: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { section, color, shown } = props;
  const band = useRef<HTMLElement>(null);
  const opened = useRef(false);
  // Opening a section closes the one above it, which can move this one off the screen.
  useEffect(() => {
    if (shown && opened.current) band.current?.scrollIntoView?.({ block: 'nearest' });
    opened.current = false;
  }, [shown]);
  let n = 0; // node count along the section, so the winding continues across units
  return (
    <Band ref={band} bandColor={color} aria-labelledby={`section-${section.id}`}>
      <h2>
        <button
          type="button"
          id={`section-${section.id}`}
          aria-expanded={shown}
          aria-controls={`section-${section.id}-units`}
          onClick={() => {
            opened.current = !shown;
            props.onToggle();
          }}
        >
          {section.title}
          <span aria-hidden="true">{shown ? '▾' : '▸'}</span>
        </button>
      </h2>
      <div id={`section-${section.id}-units`} hidden={!shown}>
        {shown && section.testOutAvailable && (
          <TestOut variant="secondary" to={`/section/${section.id}/test-out`}>
            {t('learn.testOutSection', { title: section.title })}
          </TestOut>
        )}
        {shown &&
          section.units.map((unit) => (
            <section key={unit.id} aria-labelledby={`unit-${unit.id}`}>
              <h3 id={`unit-${unit.id}`}>{unit.title}</h3>
              {unit.testOutAvailable && (
                <TestOut variant="secondary" to={`/unit/${unit.id}/test-out`}>
                  {t('learn.testOut', { title: unit.title })}
                </TestOut>
              )}
              <ol>
                {unit.lessons.map((lesson) => (
                  <LessonNode
                    key={lesson.id}
                    lesson={lesson}
                    color={lessonColor(theme, lesson.type, color)}
                    offset={winding[n++ % winding.length]!}
                  />
                ))}
                {unit.challengeAvailable && (
                  <ChallengeNode unit={unit} offset={winding[n++ % winding.length]!} />
                )}
              </ol>
            </section>
          ))}
      </div>
    </Band>
  );
}

function PathScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { courses, activeId, path, error } = useCoursePath();
  const choices = usePathSection();
  const choose = usePathSectionDispatch();

  let body;
  if (error) body = <p role="alert">{apiErrorMessage(t, error)}</p>;
  else if (courses && activeId === null) body = <p>{t('learn.noCourse')}</p>;
  else if (!path) body = <p>{t('app.loading')}</p>;
  else {
    const shown = shownSectionId(path, choices);
    body = (
      <div>
        {path.sections.map((section, s) => (
          <SectionBand
            key={section.id}
            section={section}
            color={theme.sectionColors[s % theme.sectionColors.length]!}
            shown={section.id === shown}
            onToggle={() =>
              choose({
                type: 'chosen',
                courseId: path.course.id,
                shown: section.id === shown ? null : section.id,
                current: currentSectionId(path),
              })
            }
          />
        ))}
      </div>
    );
  }

  // One centered column, so the header and stats line up with the path below them.
  return (
    <Path>
      <CourseHeader />
      <DailyStats />
      <DailyNotices />
      {body}
    </Path>
  );
}

/** FR-020, FR-023, IF-01: the Learn tab, the active course's path with a course switcher. */
export default function LearnPage() {
  return (
    <CoursePathProvider>
      <PathScreen />
    </CoursePathProvider>
  );
}
