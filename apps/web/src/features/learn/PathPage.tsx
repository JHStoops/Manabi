import { useEffect, useRef } from 'react';
import styled from '@emotion/styled';
import { useTheme } from '@emotion/react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown } from 'lucide-react';
import {
  currentSectionId,
  shownSectionId,
  usePathSection,
  usePathSectionDispatch,
} from '../../state/pathSection';
import { ledgeOf, panel, readableOn, tapTarget } from '../../theme';
import { Button, MixedText } from '../../ui';
import { apiErrorMessage } from '../auth/ui';
import { BackLink } from '../library/BackLink';
import { CoursePathProvider, useCoursePath } from './coursePath';
import { UnitTrack } from './PathTrack';
import type { PathSection } from './PathTrack';
import { PageTitle } from '../../state/pageTitle';

const Column = styled.div`
  max-width: 600px;
  margin: 0 auto;
`;

const Band = styled.section<{ bandColor: string }>`
  ${({ theme }) => panel(theme)};
  margin-bottom: ${({ theme }) => theme.spacing(3)};
  > h2 {
    position: sticky;
    top: 0;
    z-index: 2;
    margin: 0;
    /* Nothing shows past its rounded top corners while it is stuck to the top. */
    background: linear-gradient(${({ theme }) => theme.colors.background} 50%, transparent 50%);
    border-radius: 21px 21px 0 0;
    font-size: ${({ theme }) => theme.fontSizes.body};
  }
  /* FR-258: the band is the button that opens and closes its section. */
  > h2 > button {
    ${({ theme }) => tapTarget(theme)};
    display: flex;
    align-items: center;
    gap: ${({ theme }) => theme.spacing(3)};
    width: 100%;
    min-height: 64px;
    padding: ${({ theme }) => theme.spacing(3)} ${({ theme }) => theme.spacing(4)};
    border: 0;
    border-radius: 21px;
    background: none;
    box-shadow: none;
    transform: none;
    color: inherit;
    font: inherit;
    font-weight: 600;
    text-align: start;
    cursor: pointer;
    > svg {
      flex: none;
      margin-left: auto;
      transition: transform 160ms;
    }
    &[aria-expanded='true'] {
      background: ${({ bandColor }) => bandColor};
      box-shadow: 0 3px 0 ${({ bandColor }) => ledgeOf(bandColor)};
      color: ${({ bandColor }) => readableOn(bandColor, '#ffffff', '#000000')};
      > svg {
        transform: rotate(180deg);
      }
    }
  }
  > div {
    padding: ${({ theme }) => theme.spacing(5)} ${({ theme }) => theme.spacing(4)};
    /* What the focus scrolls to stops clear of the band (WCAG 2.4.11). */
    a,
    button {
      scroll-margin-top: 84px;
    }
  }
  @media (max-height: 360px) {
    > h2 {
      position: static;
    }
  }
`;

const Badge = styled.span<{ bandColor: string }>`
  flex: none;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 4px solid ${({ bandColor }) => bandColor};
  color: ${({ theme }) => theme.colors.text};
  background: ${({ theme }) => theme.colors.surface};
  font-size: 0.75rem;
  font-weight: 700;
  &[data-percent]::after {
    content: attr(data-percent);
  }
`;

const Name = styled.span`
  display: flex;
  flex-direction: column;
  line-height: 1.3;
  small {
    font-size: ${({ theme }) => theme.fontSizes.small};
    font-weight: 400;
  }
`;

const Unit = styled.section`
  margin-bottom: ${({ theme }) => theme.spacing(6)};
  &:last-child {
    margin-bottom: 0;
  }
  > header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: ${({ theme }) => theme.spacing(1)} ${({ theme }) => theme.spacing(3)};
    margin-bottom: ${({ theme }) => theme.spacing(2)};
  }
  h3 {
    margin: 0;
  }
`;

// FR-024, FR-259: a unit's or section's test-out, under its title.
const TestOut = styled(Button.withComponent(Link))`
  font-size: ${({ theme }) => theme.fontSizes.small};
`;

const SectionTestOut = styled(TestOut)`
  width: 100%;
  margin-bottom: ${({ theme }) => theme.spacing(6)};
`;

/** FR-020, FR-258: one section, its band and, while it is the shown one, its units. */
function SectionBand(props: {
  section: PathSection;
  color: string;
  shown: boolean;
  current?: number;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const { section, color, shown } = props;
  const band = useRef<HTMLElement>(null);
  const opened = useRef(false);
  // Opening a section closes the one above it, which can move this one off the screen.
  useEffect(() => {
    if (shown && opened.current) band.current?.scrollIntoView?.({ block: 'start' });
    opened.current = false;
  }, [shown]);
  const lessons = section.units.flatMap((unit) => unit.lessons);
  const done = lessons.filter((lesson) => lesson.state === 'completed').length;
  const finished = done === lessons.length && done > 0;
  const id = `section-${section.id}`;
  return (
    <Band ref={band} bandColor={color} aria-labelledby={`${id}-title`}>
      <h2>
        <button
          type="button"
          aria-labelledby={`${id}-title ${id}-done`}
          aria-expanded={shown}
          aria-controls={`${id}-units`}
          onClick={() => {
            opened.current = !shown;
            props.onToggle();
          }}
        >
          <Badge
            bandColor={color}
            aria-hidden="true"
            data-percent={
              finished ? undefined : `${Math.floor((100 * done) / Math.max(1, lessons.length))}%`
            }
          >
            {finished && <Check size={20} strokeWidth={3} />}
          </Badge>
          <Name>
            <span id={`${id}-title`}>
              <MixedText text={section.title} />
            </span>{' '}
            <small id={`${id}-done`}>
              {t('learn.lessonsDone', { done, total: lessons.length })}
            </small>
          </Name>
          <ChevronDown size={22} aria-hidden="true" />
        </button>
      </h2>
      <div id={`${id}-units`} hidden={!shown}>
        {shown && section.testOutAvailable && (
          <SectionTestOut variant="secondary" to={`/section/${section.id}/test-out`}>
            {t('learn.testOutSection', { title: section.title })}
          </SectionTestOut>
        )}
        {shown &&
          section.units.map((unit) => (
            <Unit key={unit.id} aria-labelledby={`unit-${unit.id}`}>
              <header>
                <h3 id={`unit-${unit.id}`}>
                  <MixedText text={unit.title} />
                </h3>
                {unit.testOutAvailable && (
                  <TestOut
                    variant="quiet"
                    to={`/unit/${unit.id}/test-out`}
                    aria-label={t('learn.testOut', { title: unit.title })}
                  >
                    {t('learn.testOutShort')}
                  </TestOut>
                )}
              </header>
              <UnitTrack unit={unit} color={color} current={props.current} challenge />
            </Unit>
          ))}
      </div>
    </Band>
  );
}

function WholePath() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { courses, activeId, path, error } = useCoursePath();
  const choices = usePathSection();
  const choose = usePathSectionDispatch();
  const column = useRef<HTMLDivElement>(null);
  const courseId = path?.course.id;

  // Opens at the lesson the learner is on, not at the top of what they have finished.
  useEffect(() => {
    if (courseId === undefined) return;
    column.current?.querySelector('[data-current]')?.scrollIntoView?.({ block: 'center' });
  }, [courseId]);

  let body;
  if (error) body = <p role="alert">{apiErrorMessage(t, error)}</p>;
  else if (courses && activeId === null) body = <p>{t('learn.noCourse')}</p>;
  else if (!path) body = <p>{t('app.loading')}</p>;
  else {
    const shown = shownSectionId(path, choices);
    const current = path.sections
      .flatMap((section) => section.units.flatMap((unit) => unit.lessons))
      .find((lesson) => lesson.state === 'available')?.id;
    body = path.sections.map((section, s) => (
      <SectionBand
        key={section.id}
        section={section}
        color={theme.sectionColors[s % theme.sectionColors.length]!}
        shown={section.id === shown}
        current={current}
        onToggle={() =>
          choose({
            type: 'chosen',
            courseId: path.course.id,
            shown: section.id === shown ? null : section.id,
            current: currentSectionId(path),
          })
        }
      />
    ));
  }
  return (
    <Column ref={column}>
      <BackLink to="/learn">{t('learn.today')}</BackLink>
      <PageTitle title={path?.course.title ?? t('learn.path')} />
      <h1>{path?.course.title ?? t('learn.path')}</h1>
      {body}
    </Column>
  );
}

/** FR-020, FR-258: the active course's whole path, one section open at a time. */
export default function PathPage() {
  return (
    <CoursePathProvider>
      <WholePath />
    </CoursePathProvider>
  );
}
