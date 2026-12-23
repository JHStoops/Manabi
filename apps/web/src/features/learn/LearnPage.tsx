import { useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { useTheme } from '@emotion/react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CheckCircle2, Flame, Snowflake } from 'lucide-react';
import type { CoursePath, ReviewSummary } from '@manabi/core';
import { useApi } from '../../state/session';
import { useSwitchCourse } from '../../state/switchCourse';
import { ledgeOf, panel, pressable, readableOn, tapTarget, useMediaQuery, well } from '../../theme';
import { Button, MixedText, Select } from '../../ui';
import { apiErrorMessage } from '../auth/ui';
import { BoosterChip } from './BoosterChip';
import { CoursePathProvider, useCoursePath, useCoursePathDispatch } from './coursePath';
import { RoundPips, UnitTrack, lessonIcons } from './PathTrack';
import type { PathLesson, PathSection, PathUnit } from './PathTrack';
import { PageTitle } from '../../state/pageTitle';

// FR-265: Today, the Learn tab's page: the next lesson, the reviews due, the daily goal and
// streak, and the path from where the learner is through what comes next.

const TWO_COLUMNS = '@media (min-width: 1000px)';

const Header = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing(3)};
  margin-bottom: ${({ theme }) => theme.spacing(4)};
  h1 {
    margin: 0;
  }
  select {
    max-width: 60%;
  }
`;

const Board = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing(4)};
  /* A long title wraps instead of widening its column. */
  grid-template-columns: minmax(0, 1fr);
  ${TWO_COLUMNS} {
    grid-template-columns: minmax(0, 1fr) 320px;
    grid-template-rows: auto 1fr auto;
    gap: ${({ theme }) => theme.spacing(5)};
    grid-template-areas:
      'next goal'
      'next review'
      'path path';
  }
`;

const Goal = styled.section`
  ${({ theme }) => panel(theme)};
  grid-area: auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(2)} ${({ theme }) => theme.spacing(3)};
  padding: ${({ theme }) => theme.spacing(3)} ${({ theme }) => theme.spacing(4)};
  ${TWO_COLUMNS} {
    grid-area: goal;
    padding: ${({ theme }) => theme.spacing(5)};
  }
  .ring-track {
    stroke: ${({ theme }) => well(theme)};
  }
  .ring-fill {
    stroke: ${({ theme }) => theme.colors.primary};
    transition: stroke-dashoffset 500ms ease-out;
  }
  [role='progressbar'] svg {
    display: block;
  }
  > p {
    flex: 1 1 6rem;
    margin: 0;
    font-weight: 500;
    line-height: 1.3;
  }
  > [role='group'] {
    flex-basis: 100%;
    padding-top: ${({ theme }) => theme.spacing(3)};
    border-top: 1px solid ${({ theme }) => theme.colors.border};
    p {
      margin-bottom: ${({ theme }) => theme.spacing(2)};
    }
    button {
      margin-right: ${({ theme }) => theme.spacing(2)};
    }
  }
`;

const Count = styled.span<{ tone: string }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(1)};
  font-size: 1.125rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  svg {
    color: ${({ tone }) => tone};
    fill: ${({ tone }) => tone};
    fill-opacity: 0.25;
  }
`;

const Next = styled.section<{ color: string }>`
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: ${({ theme }) => theme.spacing(5)};
  border-radius: ${({ theme }) => theme.radii.large};
  background: ${({ color }) => color};
  color: ${({ color }) => readableOn(color, '#ffffff', '#000000')};
  ${TWO_COLUMNS} {
    grid-area: next;
    padding: ${({ theme }) => theme.spacing(7)};
  }
  > svg {
    position: absolute;
    right: -18px;
    bottom: -26px;
    opacity: 0.16;
  }
  h2 {
    margin: 0 0 ${({ theme }) => theme.spacing(1)};
    font-size: ${({ theme }) => theme.fontSizes.small};
    font-weight: 500;
  }
  > strong {
    font-size: clamp(1.75rem, 1.4rem + 1.4vw, 2.25rem);
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.15;
  }
  p {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    margin: ${({ theme }) => theme.spacing(1)} 0 0;
  }
`;

/** The page's one main action: reversed out of the card's color. */
const Go = styled(Link)<{ color: string }>`
  ${({ theme }) => tapTarget(theme)};
  ${({ color }) => pressable(ledgeOf(color))};
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing(2)};
  min-height: 52px;
  margin-top: ${({ theme }) => theme.spacing(5)};
  padding: 0 ${({ theme }) => theme.spacing(6)};
  border-radius: ${({ theme }) => theme.radii.medium};
  background: ${({ color }) => readableOn(color, '#ffffff', '#000000')};
  color: ${({ color }) => (readableOn(color, '#ffffff', '#000000') === '#ffffff' ? '#1d1a1b' : '#ffffff')};
  font-size: 1.0625rem;
  font-weight: 600;
  text-decoration: none;
  &:focus-visible {
    outline-color: currentColor;
    outline-offset: -6px;
  }
  @media (max-width: 479px) {
    align-self: stretch;
  }
`;

const Reviews = styled.section`
  ${({ theme }) => panel(theme)};
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(3)};
  padding: ${({ theme }) => theme.spacing(4)};
  h2 {
    display: flex;
    align-items: baseline;
    gap: ${({ theme }) => theme.spacing(2)};
    margin: 0;
    font-size: ${({ theme }) => theme.fontSizes.body};
    font-weight: 500;
    strong {
      font-size: 2rem;
      font-weight: 700;
      line-height: 1;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
    }
    svg {
      align-self: center;
      color: ${({ theme }) => theme.colors.correct};
    }
  }
  p {
    grid-column: 1 / -1;
    margin: 0;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }
  ${TWO_COLUMNS} {
    grid-area: review;
    grid-template-columns: 1fr;
    padding: ${({ theme }) => theme.spacing(5)};
  }
`;

const ComingUp = styled.section`
  ${({ theme }) => panel(theme)};
  min-width: 0;
  padding: ${({ theme }) => theme.spacing(5)} ${({ theme }) => theme.spacing(4)};
  ${TWO_COLUMNS} {
    grid-area: path;
    padding: ${({ theme }) => theme.spacing(6)} ${({ theme }) => theme.spacing(7)};
  }
  > h2 {
    margin: 0;
    font-size: ${({ theme }) => theme.fontSizes.title};
  }
  > p {
    margin: ${({ theme }) => theme.spacing(1)} 0 ${({ theme }) => theme.spacing(2)};
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }
  > progress {
    margin-bottom: ${({ theme }) => theme.spacing(5)};
    height: 8px;
  }
  h3 {
    margin: ${({ theme }) => theme.spacing(3)} 0 ${({ theme }) => theme.spacing(1)};
  }
`;

const Units = styled.div`
  display: grid;
  gap: 0 ${({ theme }) => theme.spacing(6)};
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
`;

const WholePath = styled(Button.withComponent(Link))`
  width: 100%;
  margin-top: ${({ theme }) => theme.spacing(4)};
`;

const StartReview = Button.withComponent(Link);

const Available = styled.section`
  ${({ theme }) => panel(theme)};
  margin-bottom: ${({ theme }) => theme.spacing(4)};
  padding: ${({ theme }) => theme.spacing(5)};
  h2 {
    margin: 0 0 ${({ theme }) => theme.spacing(3)};
  }
  ul {
    display: grid;
    gap: ${({ theme }) => theme.spacing(3)};
    list-style: none;
    margin: 0;
    padding: 0;
  }
  button {
    width: 100%;
    min-height: 52px;
  }
`;

const FLAME = '#e2650f';
const ICE = '#2b87c4';
const RING_RADIUS = 24;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** FR-161, FR-163, FR-164: the daily goal ring, the streak flame and the freezes held. */
function DailyGoal() {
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
    <Goal aria-label={t('learn.dailyGoal')}>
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
          <g fill="none" strokeWidth="8" transform="rotate(-90 28 28)">
            <circle className="ring-track" cx="28" cy="28" r={RING_RADIUS} />
            <circle
              className="ring-fill"
              data-testid="goal-ring-fill"
              cx="28"
              cy="28"
              r={RING_RADIUS}
              strokeLinecap={done > 0 ? 'round' : 'butt'}
              strokeDasharray={RING_LENGTH}
              strokeDashoffset={RING_LENGTH * (1 - done / stats.dailyGoal)}
            />
          </g>
        </svg>
      </div>
      <p>{t('learn.dailyGoalValue', { xp: stats.todayXp, goal: stats.dailyGoal })}</p>
      <Count role="img" tone={FLAME} aria-label={t('learn.streak', { count: stats.currentStreak })}>
        <Flame size={22} aria-hidden="true" />
        <span aria-hidden="true">{stats.currentStreak}</span>
      </Count>
      <Count role="img" tone={ICE} aria-label={t('learn.freezes', { count: stats.freezes })}>
        <Snowflake size={20} aria-hidden="true" />
        <span aria-hidden="true">{stats.freezes}</span>
      </Count>
      <BoosterChip booster={stats.booster} />
      {stats.pendingFreezeSpend && (
        <div role="group" aria-label={t('learn.freezeOffer')}>
          <p>
            {t('learn.freezePrompt', {
              count: stats.pendingFreezeSpend.days,
              streak: stats.currentStreak,
            })}
          </p>
          <Button type="button" onClick={() => void choose(true)}>
            {t('learn.yes')}
          </Button>
          <Button type="button" variant="secondary" onClick={() => void choose(false)}>
            {t('learn.no')}
          </Button>
        </div>
      )}
    </Goal>
  );
}

/** The review summary; null while loading. A failure leaves its cards out; the path still shows. */
function useReviewSummary() {
  const api = useApi();
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  useEffect(() => {
    let current = true;
    api.GET('/api/v1/reviews/summary').then(
      (loaded) => current && setSummary(loaded),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [api]);
  return summary;
}

/** FR-113, FR-115, FR-168: the reviews due and a way in; it suggests, and never blocks a lesson. */
function DueReviews({ summary }: { summary: ReviewSummary }) {
  const { t, i18n } = useTranslation();
  const { dueNow } = summary;
  const next = summary.forecast.find((day) => day.count > 0);
  return (
    <Reviews aria-labelledby="due-reviews">
      <h2 id="due-reviews">
        {dueNow > 0 ? (
          <>
            <strong>{dueNow}</strong> {t('learn.reviewsDue', { count: dueNow })}
          </>
        ) : (
          <>
            <CheckCircle2 size={22} aria-hidden="true" /> {t('learn.caughtUp')}
          </>
        )}
      </h2>
      {dueNow === 0 ? (
        <p>
          {next
            ? t('learn.nextReviews', {
                count: next.count,
                day: new Date(`${next.date}T00:00:00`).toLocaleDateString(i18n.language, {
                  weekday: 'long',
                }),
              })
            : t('learn.noneSoon')}
        </p>
      ) : summary.reviewsLeftToday === 0 ? (
        <p>{t('review.capReached')}</p>
      ) : (
        <StartReview variant="secondary" to="/review/session">
          {t('review.start')}
        </StartReview>
      )}
      {summary.reviewFirst && <p role="status">{t('review.reviewFirst', { count: dueNow })}</p>}
    </Reviews>
  );
}

interface Stop {
  section: PathSection;
  color: string;
  unit: PathUnit;
  lesson: PathLesson;
}

/** The lessons Today shows: the last one done, the one to do and what follows it. */
const SHOWN_BEFORE = 1;
const SHOWN_AFTER = 6;

function stopsOf(path: CoursePath, colors: string[]): Stop[] {
  return path.sections.flatMap((section, s) =>
    section.units.flatMap((unit) =>
      unit.lessons.map((lesson) => ({
        section,
        color: colors[s % colors.length]!,
        unit,
        lesson,
      })),
    ),
  );
}

function NextLesson({ stop, capReached }: { stop: Stop | undefined; capReached: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  if (!stop) {
    return (
      <Next color={theme.colors.primary} aria-labelledby="next-lesson">
        <strong id="next-lesson">{t('learn.courseDone')}</strong>
        <p>{t('learn.courseDoneText')}</p>
      </Next>
    );
  }
  const { lesson, unit, color } = stop;
  const Icon = lessonIcons[lesson.type];
  return (
    <Next color={color} aria-labelledby="next-lesson">
      <Icon size={150} strokeWidth={1.75} aria-hidden="true" />
      <h2 id="next-lesson">{t('learn.nextLesson')}</h2>
      <strong>
        <MixedText text={lesson.title} />
      </strong>
      <p>
        {t('learn.lessonIn', { type: t(`learn.lessonType.${lesson.type}`), unit: unit.title })}
        {lesson.rounds > 1 && <RoundPips done={lesson.roundsDone} total={lesson.rounds} />}
      </p>
      {capReached && <p role="status">{t('review.newItemCapReached')}</p>}
      <Go to={`/lesson/${lesson.id}`} color={color}>
        {t(lesson.roundsDone > 0 ? 'learn.continueLesson' : 'learn.startLesson')}
        <ArrowRight size={20} aria-hidden="true" />
      </Go>
    </Next>
  );
}

function PathAhead({ stops, at }: { stops: Stop[]; at: number }) {
  const { t } = useTranslation();
  const from = Math.max(0, (at < 0 ? stops.length : at) - SHOWN_BEFORE);
  const shown = stops.slice(from, from + SHOWN_BEFORE + 1 + SHOWN_AFTER);
  const here = stops[at] ?? stops.at(-1);
  if (!here) return null;
  const inSection = stops.filter((stop) => stop.section === here.section);
  const done = inSection.filter((stop) => stop.lesson.state === 'completed').length;
  const units = [...new Set(shown.map((stop) => stop.unit))];
  return (
    <ComingUp aria-labelledby="coming-up">
      <h2 id="coming-up">
        <MixedText text={here.section.title} />
      </h2>
      <p id="coming-up-done">{t('learn.lessonsDone', { done, total: inSection.length })}</p>
      <progress aria-labelledby="coming-up" value={done} max={inSection.length} />
      <Units>
        {units.map((unit) => {
          const ofUnit = shown.filter((stop) => stop.unit === unit);
          return (
            <section key={unit.id} aria-labelledby={`unit-${unit.id}`}>
              <h3 id={`unit-${unit.id}`}>
                <MixedText text={unit.title} />
              </h3>
              <UnitTrack
                unit={unit}
                lessons={ofUnit.map((stop) => stop.lesson)}
                color={ofUnit[0]!.color}
                current={stops[at]?.lesson.id}
              />
            </section>
          );
        })}
      </Units>
      <WholePath variant="secondary" to="/learn/path">
        {t('learn.wholePath')}
      </WholePath>
    </ComingUp>
  );
}

function Today() {
  const { t } = useTranslation();
  const theme = useTheme();
  const dispatch = useCoursePathDispatch();
  const switchCourse = useSwitchCourse();
  // FR-261: from here up the side rail has the course selector.
  const wide = useMediaQuery('(min-width: 768px)');
  const { courses, activeId, path, error } = useCoursePath();
  const summary = useReviewSummary();
  const enrolled = courses?.filter((c) => c.enrolled) ?? [];
  const available = courses?.filter((c) => !c.enrolled && c.status === 'published') ?? [];

  // FR-023: enrolling enrolls in a new course; in an enrolled one it only makes it the active one.
  async function switchTo(courseId: number) {
    try {
      await switchCourse(courseId);
      dispatch({ type: 'activated', courseId });
    } catch (error) {
      dispatch({ type: 'failed', error });
    }
  }

  const stops = path ? stopsOf(path, theme.sectionColors) : [];
  const at = stops.findIndex((stop) => stop.lesson.state === 'available');
  const offer = available.length > 0 && (
    <Available aria-labelledby="available-courses">
      <h2 id="available-courses">{t('learn.availableCourses')}</h2>
      <ul>
        {available.map((c) => (
          <li key={c.id}>
            <Button
              type="button"
              variant={activeId === null ? 'primary' : 'secondary'}
              onClick={() => void switchTo(c.id)}
            >
              {t('learn.enroll', { title: c.title })}
            </Button>
          </li>
        ))}
      </ul>
    </Available>
  );

  return (
    <>
      <Header>
        <PageTitle title={t('learn.today')} />
        <h1>{t('learn.today')}</h1>
        {!wide && enrolled.length > 1 && (
          <Select
            aria-label={t('learn.course')}
            value={activeId ?? ''}
            onChange={(e) => void switchTo(Number(e.target.value))}
          >
            {enrolled.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
        )}
      </Header>
      {error ? <p role="alert">{apiErrorMessage(t, error)}</p> : null}
      {!error && courses && activeId === null && <p>{t('learn.noCourse')}</p>}
      {activeId === null && offer}
      <Board>
        {activeId !== null && <DailyGoal />}
        {path && stops.length > 0 && (
          <NextLesson stop={stops[at]} capReached={summary?.newItemCapReached ?? false} />
        )}
        {activeId !== null && summary && <DueReviews summary={summary} />}
        {path && <PathAhead stops={stops} at={at} />}
      </Board>
      {!error && !path && (courses === null || activeId !== null) && <p>{t('app.loading')}</p>}
      {activeId !== null && offer}
    </>
  );
}

/** FR-020, FR-023, FR-265, IF-01: the Learn tab. */
export default function LearnPage() {
  return (
    <CoursePathProvider>
      <Today />
    </CoursePathProvider>
  );
}
