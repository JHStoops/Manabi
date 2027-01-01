import { useContext, useEffect, useId, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { ChevronDown, Plus } from 'lucide-react';
import type { CourseListEntry, LanguagePlugin } from '@manabi/core';
import { useSettings } from './state/session';
import { AvailableCoursesContext, EnrolledCoursesContext, plugins } from './state/plugins';
import { useSwitchCourse } from './state/switchCourse';
import { floating, tapTarget, well } from './theme';

// FR-261 (#447): the course selector at the top of the side rail: the active course's language
// with its flag, opening the list of the learner's other courses. #638: the list ends with
// "Add a course", which opens the published courses the learner is not enrolled in.

const Root = styled.div`
  position: relative;
  margin-bottom: ${({ theme }) => theme.spacing(4)};
  /* In the mobile header (centred in a row) it needs no space below. */
  @media (max-width: 767px) {
    margin-bottom: 0;
  }
  /* On the narrow rail the language sits under its flag. */
  @media (min-width: 768px) and (max-width: 1119px) {
    > button {
      flex-direction: column;
      gap: 2px;
      font-size: 0.75rem;
      > svg {
        margin: 0;
      }
    }
  }
`;

const Choice = styled.button`
  ${({ theme }) => tapTarget(theme)};
  width: 100%;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(2)};
  padding: ${({ theme }) => theme.spacing(2)};
  border: 0;
  box-shadow: none;
  border-radius: ${({ theme }) => theme.radii.small};
  background: none;
  color: ${({ theme }) => theme.colors.text};
  font: inherit;
  font-size: ${({ theme }) => theme.fontSizes.small};
  font-weight: 600;
  text-align: start;
  cursor: pointer;
  &:hover,
  &[aria-current='true'] {
    background: ${({ theme }) => well(theme)};
  }
  > svg {
    flex: none;
    margin-left: auto;
    color: ${({ theme }) => theme.colors.textMuted};
  }
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary};
  }
`;

const Flag = styled.img`
  flex: none;
  width: 24px;
  height: 16px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 2px;
`;

const List = styled.ul`
  ${({ theme }) => floating(theme)};
  position: absolute;
  z-index: 10;
  min-width: 100%;
  width: max-content;
  max-width: 280px;
  margin: ${({ theme }) => theme.spacing(1)} 0 0;
  padding: ${({ theme }) => theme.spacing(1)};
  list-style: none;
  /* The mobile header puts the selector at the right edge. */
  @media (max-width: 767px) {
    right: 0;
  }
  @media (max-height: 480px) {
    position: static;
  }
`;

const Offered = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;

const flagUrl = (plugin: LanguagePlugin) => `data:image/svg+xml,${encodeURIComponent(plugin.flag)}`;

/** The course's flag and language, or its title when another course has the same language. */
function CourseName({ course, all }: { course: CourseListEntry; all: readonly CourseListEntry[] }) {
  const plugin = plugins.has(course.plugin) ? plugins.get(course.plugin) : null;
  const alone = all.filter((c) => c.plugin === course.plugin).length === 1;
  return (
    <>
      {plugin && <Flag src={flagUrl(plugin)} aria-hidden="true" />}
      <span>{plugin && alone ? plugin.name : course.title}</span>
    </>
  );
}

export function CourseSelector() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const listId = useId();
  const offeredId = useId();
  const courses = useContext(EnrolledCoursesContext);
  const offered = useContext(AvailableCoursesContext);
  const { activeCourseId } = useSettings();
  const switchCourse = useSwitchCourse();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [failed, setFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  // A course just added is not enrolled until the provider refetches; keep the selector mounted.
  const all = [...courses, ...offered];
  const active = all.find((c) => c.id === activeCourseId);
  if (!active) return null;

  async function choose(courseId: number) {
    setOpen(false);
    setAdding(false);
    setFailed(false);
    button.current?.focus();
    if (courseId === activeCourseId) return;
    try {
      await switchCourse(courseId);
      // The page open now may show something of the other course (a word, a story).
      void navigate('/learn');
    } catch {
      setFailed(true);
    }
  }

  return (
    <Root ref={root} role="group" aria-label={t('nav.course')}>
      <Choice
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => {
          setOpen(!open);
          setAdding(false);
        }}
      >
        <CourseName course={active} all={all} />
        <ChevronDown size={18} aria-hidden="true" />
      </Choice>
      {open && (
        <List id={listId}>
          {courses.map((course) => (
            <li key={course.id}>
              <Choice
                type="button"
                aria-current={course.id === activeCourseId}
                onClick={() => void choose(course.id)}
              >
                <CourseName course={course} all={all} />
              </Choice>
            </li>
          ))}
          {offered.length > 0 && (
            <li>
              <Choice
                type="button"
                aria-expanded={adding}
                aria-controls={adding ? offeredId : undefined}
                onClick={() => setAdding(!adding)}
              >
                <Plus size={18} aria-hidden="true" />
                <span>{t('nav.addCourse')}</span>
              </Choice>
              {adding && (
                <Offered id={offeredId} aria-label={t('nav.addCourse')}>
                  {offered.map((course) => (
                    <li key={course.id}>
                      <Choice type="button" onClick={() => void choose(course.id)}>
                        <CourseName course={course} all={all} />
                      </Choice>
                    </li>
                  ))}
                </Offered>
              )}
            </li>
          )}
        </List>
      )}
      {failed && <p role="alert">{t('nav.courseFailed')}</p>}
    </Root>
  );
}
