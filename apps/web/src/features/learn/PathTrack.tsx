import styled from '@emotion/styled';
import { useTheme } from '@emotion/react';
import type { Theme } from '@emotion/react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AudioLines,
  Blocks,
  Check,
  Lock,
  MessageCircle,
  PencilLine,
  Shapes,
  Star,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { CoursePath, LessonState, LessonType } from '@manabi/core';
import { contrastRatio, ledgeOf, tapTarget, wash } from '../../theme';
import { MixedText, VisuallyHidden } from '../../ui';

// FR-020, Product Spec sections 3 and 10: the winding path, drawn like a line map: lessons are
// named stations on a track in the section's color, filled in as far as the learner has come.

export type PathSection = CoursePath['sections'][number];
export type PathUnit = PathSection['units'][number];
export type PathLesson = PathUnit['lessons'][number];

export const lessonIcons: Record<LessonType, LucideIcon> = {
  kana: PencilLine,
  vocabulary: MessageCircle,
  kanji: Shapes,
  grammar: Blocks,
  listening: AudioLines,
  unit_review: Star,
};

/** Product Spec sections 3 and 10: each lesson type keeps its color; kana takes the section's. */
export function lessonColor(theme: Theme, type: LessonType, sectionColor: string): string {
  if (type === 'kana') return sectionColor;
  if (type === 'unit_review') return theme.lessonColors.review;
  return theme.lessonColors[type];
}

/** The track still ahead: neutral, and plain to see on a panel. */
const ahead = (theme: Theme) => wash(theme, theme.colors.text, 16);

const ROW = 84;
const NODE = 56;
/** How far the track swings to the side, and where along the swing each station sits, repeating. */
const SWING = 64;
const winding = [0, 0.45, 0.9, 1, 0.55, 0.1];
const TRACK = 10;
/** Room for the halo of the lesson the learner is on. */
const INSET = 8;

const Stations = styled.ol`
  list-style: none;
  margin: 0;
  padding: 0;
`;

const Stop = styled.li`
  position: relative;
  height: ${ROW}px;
  > svg {
    position: absolute;
    top: ${ROW / 2}px;
    left: ${INSET}px;
    overflow: visible;
    pointer-events: none;
  }
`;

const Station = styled.button<{ nodeColor: string; at: number; lessonState: LessonState }>`
  ${({ theme }) => tapTarget(theme)};
  position: relative;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(4)};
  width: 100%;
  height: ${ROW}px;
  padding: 0 ${({ theme }) => theme.spacing(2)} 0 ${({ at }) => INSET + at * SWING}px;
  border: 0;
  border-radius: ${({ theme }) => theme.radii.medium};
  background: none;
  box-shadow: none;
  color: ${({ theme }) => theme.colors.text};
  font: inherit;
  text-align: start;
  &:active:not(:disabled) {
    transform: none;
    box-shadow: none;
  }
  > span:first-of-type {
    position: relative;
    flex: none;
    display: grid;
    place-items: center;
    width: ${NODE}px;
    height: ${NODE}px;
    border-radius: 50%;
    transition:
      transform 80ms,
      box-shadow 80ms;
    ${({ lessonState, nodeColor, theme }) =>
      lessonState === 'locked'
        ? `background: ${theme.colors.surface};
           border: 3px solid ${ahead(theme)};
           color: ${theme.colors.textMuted};`
        : // WCAG 1.4.11: the icon needs 3:1 on the lesson color.
          `background: ${nodeColor};
           color: ${contrastRatio(nodeColor, '#ffffff') >= 3 ? '#ffffff' : '#000000'};
           box-shadow: 0 4px 0 ${ledgeOf(nodeColor)}${
             lessonState === 'available' ? `, 0 0 0 7px ${wash(theme, nodeColor, 26)}` : ''
           };`}
  }
  &:active:not(:disabled) > span:first-of-type {
    transform: translateY(3px);
    box-shadow: 0 1px 0 ${({ nodeColor }) => ledgeOf(nodeColor)};
  }
  > span:last-of-type {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  strong {
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    font-weight: ${({ lessonState }) => (lessonState === 'available' ? 700 : 500)};
    line-height: 1.25;
    color: ${({ lessonState, theme }) =>
      lessonState === 'locked' ? theme.colors.textMuted : theme.colors.text};
  }
  small {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => theme.spacing(1)};
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
    > span:first-letter {
      text-transform: uppercase;
    }
  }
  @media (hover: hover) {
    &:hover:not(:disabled) strong {
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
  }
`;

const Rounds = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: ${({ theme }) => theme.spacing(1)};
  > i {
    width: 14px;
    height: 6px;
    border-radius: 3px;
    background: currentColor;
    opacity: 0.25;
    &[data-done='true'] {
      opacity: 1;
    }
  }
  /* The count says the same in less room. */
  @media (max-width: 359px) {
    > i {
      display: none;
    }
  }
  > b {
    margin-left: 3px;
    font-weight: 500;
    &::after {
      content: attr(data-count);
    }
  }
`;

/** FR-257: a lesson's rounds as pips and a count; the button's own label says it in words. */
export function RoundPips({ done, total }: { done: number; total: number }) {
  const { t } = useTranslation();
  return (
    <Rounds aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <i key={i} data-done={i < done} />
      ))}
      {/* Drawn by CSS, so it is no part of the visible label that the button's name must hold. */}
      <b data-count={t('learn.roundsShort', { done, total })} />
    </Rounds>
  );
}

/** The piece of track from one station to the next. */
function Segment({ from, to, color }: { from: number; to: number; color: string }) {
  const x = (at: number) => NODE / 2 + at * SWING;
  return (
    <svg width={NODE + SWING} height={ROW} aria-hidden="true">
      <path
        d={`M${x(from)} 0 C${x(from)} ${ROW / 2} ${x(to)} ${ROW / 2} ${x(to)} ${ROW}`}
        fill="none"
        stroke={color}
        strokeWidth={TRACK}
      />
    </svg>
  );
}

interface StationProps {
  id: string;
  state: LessonState;
  title: string;
  detail: string;
  label: string;
  color: string;
  Icon: LucideIcon;
  to: string;
  rounds?: { done: number; total: number };
}

/**
 * The stations of one unit. NFR-31: state is carried by the icon and by filled or hollow, and by
 * the accessible label, never by color alone.
 */
function Line({
  stations,
  color,
  current,
}: {
  stations: StationProps[];
  color: string;
  current?: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const theme = useTheme();
  return (
    <Stations>
      {stations.map((s, i) => {
        const at = winding[i % winding.length]!;
        const next = stations[i + 1];
        const StateIcon = s.state === 'completed' ? Check : s.Icon;
        return (
          <Stop key={s.id}>
            {next && (
              <Segment
                from={at}
                to={winding[(i + 1) % winding.length]!}
                color={next.state === 'locked' ? ahead(theme) : color}
              />
            )}
            <Station
              type="button"
              nodeColor={s.color}
              at={at}
              lessonState={s.state}
              disabled={s.state === 'locked'}
              data-state={s.state}
              data-current={s.id === current || undefined}
              // Product Spec section 3: an open lesson starts at its intro in the lesson player.
              onClick={() => navigate(s.to)}
            >
              {/* The whole name, with its words in their own language (WCAG 3.1.2). */}
              <VisuallyHidden as="b">
                <MixedText text={s.label} />
              </VisuallyHidden>
              <span aria-hidden="true">
                <StateIcon size={26} strokeWidth={s.state === 'completed' ? 3.5 : 2.25} />
              </span>
              <span aria-hidden="true">
                <strong>
                  <MixedText text={s.title} />
                </strong>{' '}
                <small>
                  {s.state === 'locked' && <Lock size={13} />}
                  {s.detail === s.title ? <span>{t(`learn.state.${s.state}`)}</span> : s.detail}
                  {s.rounds && <RoundPips {...s.rounds} />}
                </small>
              </span>
            </Station>
          </Stop>
        );
      })}
    </Stations>
  );
}

/** Lessons of one unit on the track, with its optional challenge last (FR-057). */
export function UnitTrack({
  unit,
  lessons = unit.lessons,
  color,
  current,
  challenge = false,
}: {
  unit: PathUnit;
  /** The lessons to show; all of the unit's when left out. */
  lessons?: PathLesson[];
  /** The section's color. */
  color: string;
  /** The id of the lesson the learner is on. */
  current?: number;
  challenge?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const stations = lessons.map((lesson): StationProps => {
    const type = t(`learn.lessonType.${lesson.type}`);
    // FR-257: an open lesson of several rounds says how many are done.
    const rounds =
      lesson.state === 'available' && lesson.rounds > 1
        ? { done: lesson.roundsDone, total: lesson.rounds }
        : undefined;
    const state = t(`learn.state.${lesson.state}`);
    // The name starts with what is shown: "Listening" is shown with its state, not its type again.
    const label =
      lesson.title === type
        ? t('learn.lessonLabelShort', { title: lesson.title, state })
        : t('learn.lessonLabel', { title: lesson.title, type, state });
    return {
      id: `l${lesson.id}`,
      state: lesson.state,
      title: lesson.title,
      detail: type,
      label: rounds ? `${label}, ${t('learn.rounds', rounds)}` : label,
      color: lessonColor(theme, lesson.type, color),
      Icon: lessonIcons[lesson.type],
      to: `/lesson/${lesson.id}`,
      rounds,
    };
  });
  if (challenge && unit.challengeAvailable) {
    // It shows only when the path offers it, and is marked done once completed; it unlocks nothing.
    const state = unit.challengeCompleted ? 'completed' : 'available';
    stations.push({
      id: 'challenge',
      state,
      title: t('learn.challenge'),
      detail: t('learn.challengeOptional'),
      label: t('learn.challengeLabel', { title: unit.title, state: t(`learn.state.${state}`) }),
      color: theme.colors.primary,
      Icon: Zap,
      to: `/unit/${unit.id}/challenge`,
    });
  }
  return <Line stations={stations} color={color} current={`l${current}`} />;
}
