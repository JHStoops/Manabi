import { useContext, useEffect, useState } from 'react';
import { css, useTheme, type Theme } from '@emotion/react';
import styled from '@emotion/styled';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookA, BookOpen, ChevronRight, Component, Dumbbell, ListChecks, Tags } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { LISTENING_EXERCISE_TYPES } from '@manabi/core';
import type { CoursePath, PracticeModeEntry } from '@manabi/core';
import { ActivePluginContext, useFeatures } from '../../state/plugins';
import { useApi, useSettings } from '../../state/session';
import { fieldEdge, panel, tapTarget, wash } from '../../theme';
import { Button, Input, MixedText } from '../../ui';
import { lessonIcons } from '../learn/PathTrack';
import { PageTitle } from '../../state/pageTitle';

// FR-241, IF-03: the Library landing page. One large tappable entry per area, stacked on phones
// and in columns from 768 px.

const Entries = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: ${({ theme }) => theme.spacing(3)};
  grid-template-columns: minmax(0, 1fr);
  @media (min-width: 768px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: ${({ theme }) => theme.spacing(4)};
  }
`;

const entryStyle = (theme: Theme) => css`
  ${tapTarget(theme)};
  ${panel(theme)};
  box-sizing: border-box;
  height: 100%;
  padding: ${theme.spacing(4)};
  color: ${theme.colors.text};
  strong {
    display: block;
    font-size: 1.0625rem;
    font-weight: 600;
  }
  strong + span {
    color: ${theme.colors.textMuted};
    font-size: ${theme.fontSizes.small};
  }
`;

const EntryLink = styled(Link)`
  ${({ theme }) => entryStyle(theme)};
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(4)};
  text-decoration: none;
  > svg {
    flex: none;
    margin-left: auto;
    color: ${({ theme }) => theme.colors.textMuted};
  }
  @media (hover: hover) {
    &:hover {
      border-color: ${({ theme }) => fieldEdge(theme)};
    }
  }
`;

/** An area's icon on a tint of its color; the areas a lesson type teaches share its color. */
const Mark = styled.div<{ tint: string }>`
  flex: none;
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: ${({ theme }) => theme.radii.medium};
  background: ${({ theme, tint }) => wash(theme, tint, 14)};
  color: ${({ theme, tint }) => `color-mix(in srgb, ${tint} 75%, ${theme.colors.text})`};
`;

function Entry(props: {
  to: string;
  state?: unknown;
  title: string;
  text: string;
  Icon: LucideIcon;
  tint?: string;
}) {
  const theme = useTheme();
  const { Icon } = props;
  return (
    <EntryLink to={props.to} state={props.state}>
      <Mark tint={props.tint ?? theme.colors.primary} aria-hidden="true">
        <Icon size={24} />
      </Mark>
      <div>
        <strong>
          <MixedText text={props.title} />
        </strong>
        <span>
          <MixedText text={props.text} />
        </span>
      </div>
      <ChevronRight size={20} aria-hidden="true" />
    </EntryLink>
  );
}

const Group = styled.section`
  margin-top: ${({ theme }) => theme.spacing(7)};
  h2 {
    margin: 0 0 ${({ theme }) => theme.spacing(3)};
  }
`;

const LookUp = styled.form`
  display: flex;
  gap: ${({ theme }) => theme.spacing(2)};
  max-width: 560px;
  input {
    flex: 1;
    min-width: 0;
    min-height: 52px;
    border-radius: ${({ theme }) => theme.radii.medium};
  }
  button {
    min-height: 52px;
  }
`;

// FR-249: a mode with a picker is a panel, not a link: it starts from its Start button.
// It takes its own height rather than its grid row's, so a short panel leaves no empty box.
const Panel = styled.div(
  ({ theme }) => css`
    ${entryStyle(theme)};
    height: auto;
    align-self: start;
  `,
);

const Picks = styled.fieldset`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing(2)};
  border: 0;
  margin: ${({ theme }) => theme.spacing(4)} 0;
  padding: 0;
  legend {
    padding: 0;
    margin-bottom: ${({ theme }) => theme.spacing(2)};
    font-size: ${({ theme }) => theme.fontSizes.small};
    font-weight: 500;
  }
`;

const Pick = styled.label`
  ${({ theme }) => tapTarget(theme)};
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(2)};
  padding: 0 ${({ theme }) => theme.spacing(3)};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.medium};
  line-height: 1.2;
  cursor: pointer;
  &:has(input:checked) {
    border-color: ${({ theme }) => theme.colors.primary};
    background: ${({ theme }) => wash(theme, theme.colors.primary, 8)};
  }
  input {
    flex: none;
  }
  small {
    display: block;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 0.75rem;
  }
`;

/**
 * FR-249 (owner decision on #289): a mode's options as checkboxes, the learned ones ticked; any
 * may be ticked (nothing is locked). Start plays the session with the ticked options.
 */
function PracticeModePicker({ mode, courseId }: { mode: PracticeModeEntry; courseId: number }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [picked, setPicked] = useState(
    () => new Set(mode.options.filter((o) => o.learned).map((o) => o.id)),
  );
  const toggle = (id: string, on: boolean) =>
    setPicked((old) => {
      const next = new Set(old);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const start = () => {
    const ids = mode.options.filter((o) => picked.has(o.id)).map((o) => o.id);
    const search = new URLSearchParams({ options: ids.join(',') });
    navigate(`/practice/${courseId}/${encodeURIComponent(mode.id)}?${search}`, {
      state: { from: pathname },
    });
  };
  return (
    <Panel>
      <strong>
        <MixedText text={mode.title} />
      </strong>
      <span>
        <MixedText text={mode.description} />
      </span>
      <Picks>
        <legend>{t('practiceModes.pick')}</legend>
        {mode.options.map((option) => (
          <Pick key={option.id}>
            <input
              type="checkbox"
              checked={picked.has(option.id)}
              onChange={(e) => toggle(option.id, e.target.checked)}
            />
            <div>
              <MixedText text={option.label} />
              {!option.learned && <small>{t('practiceModes.notLearned')}</small>}
            </div>
          </Pick>
        ))}
      </Picks>
      <Button type="button" disabled={picked.size === 0} onClick={start}>
        {t('practiceModes.start')}
      </Button>
    </Panel>
  );
}

/**
 * FR-254 (owner decision on #295): the section levels as checkboxes, the learner's current one
 * ticked; any may be ticked (nothing is locked). Start plays the session on the ticked levels.
 */
function ListeningPicker({ courseId }: { courseId: number }) {
  const { t } = useTranslation();
  const api = useApi();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [path, setPath] = useState<CoursePath | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);
  useEffect(() => {
    let current = true;
    // A failure only leaves the picker empty; it must not hide the Library.
    api.GET('/api/v1/courses/{id}/path', { params: { path: { id: String(courseId) } } }).then(
      (loaded) => current && setPath(loaded),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [api, courseId]);
  const levels = [...new Set(path?.sections.map((s) => s.levelCode))];
  // The first level with a lesson not completed yet; the last one when all are.
  const here =
    path?.sections.find((s) => s.units.some((u) => u.lessons.some((l) => l.state !== 'completed')))
      ?.levelCode ?? levels.at(-1);
  const ticked = picked ?? new Set(here ? [here] : []);
  const toggle = (level: string, on: boolean) => {
    const next = new Set(ticked);
    if (on) next.add(level);
    else next.delete(level);
    setPicked(next);
  };
  const start = () => {
    const search = new URLSearchParams({ levels: levels.filter((l) => ticked.has(l)).join(',') });
    navigate(`/listening/${courseId}?${search}`, { state: { from: pathname } });
  };
  return (
    <Panel>
      <strong>{t('listening.title')}</strong>
      <span>{t('listening.description')}</span>
      <Picks>
        <legend>{t('listening.pick')}</legend>
        {levels.map((level) => (
          <Pick key={level}>
            <input
              type="checkbox"
              checked={ticked.has(level)}
              onChange={(e) => toggle(level, e.target.checked)}
            />
            <div>{level}</div>
          </Pick>
        ))}
      </Picks>
      <Button type="button" disabled={ticked.size === 0} onClick={start}>
        {t('listening.start')}
      </Button>
    </Panel>
  );
}

/**
 * FR-246: one entry per practice mode the active course's plugin offers; none (and no heading)
 * when it offers none. Title and description are the plugin's, as the API gives them.
 */
function PracticeModeEntries() {
  const { t } = useTranslation();
  const api = useApi();
  const { activeCourseId } = useSettings();
  const { pathname } = useLocation();
  const [modes, setModes] = useState<PracticeModeEntry[]>([]);
  // FR-254, FR-131, FR-135: listening practice needs a plugin that makes listening exercises. The
  // server is always set up to serve clips, so a voiceless device still gets the entry; the session
  // plays each exercise from its clip and skips it when the clip does not load (FR-135).
  // shortcut: the entry shows even when the TTS engine is down and the device has no voice, so
  // that session skips every exercise; add a server flag for "clips served" if learners report it.
  const plugin = useContext(ActivePluginContext);
  const listening =
    activeCourseId !== null &&
    !!plugin &&
    LISTENING_EXERCISE_TYPES.some((type) => Object.hasOwn(plugin.generators, type));
  useEffect(() => {
    setModes([]);
    if (activeCourseId === null) return;
    let current = true;
    // A failure only leaves the entries out; it must not hide the Library.
    api
      .GET('/api/v1/courses/{id}/practice-modes', {
        params: { path: { id: String(activeCourseId) } },
      })
      .then(
        (list) => current && setModes(list.modes),
        () => {},
      );
    return () => {
      current = false;
    };
  }, [api, activeCourseId]);
  if (modes.length === 0 && !listening) return null;
  return (
    <Group aria-labelledby="practice-modes">
      <h2 id="practice-modes">{t('practiceModes.heading')}</h2>
      <Entries>
        {/* The plain ones first, so the taller panels with choices sit together. */}
        {[...modes]
          .sort((a, b) => Math.sign(a.options.length) - Math.sign(b.options.length))
          .map((mode) => (
            <li key={mode.id}>
              {mode.options.length > 0 ? (
                <PracticeModePicker mode={mode} courseId={activeCourseId!} />
              ) : (
                <Entry
                  to={`/practice/${activeCourseId}/${encodeURIComponent(mode.id)}`}
                  state={{ from: pathname }}
                  title={mode.title}
                  text={mode.description}
                  Icon={Dumbbell}
                />
              )}
            </li>
          ))}
        {listening && (
          <li>
            <ListeningPicker courseId={activeCourseId} />
          </li>
        )}
      </Entries>
    </Group>
  );
}

type Area = { title: string; text: string; to: string; Icon: LucideIcon; tint?: string };

export default function LibraryPage() {
  const { t } = useTranslation();
  const { lessonColors } = useTheme();
  const { characterStudy } = useFeatures();
  const navigate = useNavigate();
  const [word, setWord] = useState('');
  const area = (
    id: 'words' | 'kanji' | 'grammar' | 'dictionary' | 'topics' | 'stories' | 'byComponent',
    to: string,
    Icon: LucideIcon,
    tint?: string,
  ): Area => ({ title: t(`library.${id}`), text: t(`library.landing.${id}`), to, Icon, tint });
  const groups = {
    reference: [
      // FR-101: the vocabulary list, for every course.
      area('words', '/library/words', lessonIcons.vocabulary, lessonColors.vocabulary),
      // FR-241: the Kanji area only for a course whose plugin has character study.
      ...(characterStudy
        ? [area('kanji', '/library/kanji', lessonIcons.kanji, lessonColors.kanji)]
        : []),
      area('grammar', '/library/grammar', lessonIcons.grammar, lessonColors.grammar),
      // FR-263: the full dictionary, for every course.
      area('dictionary', '/library/dictionary', BookA),
    ],
    explore: [
      // FR-253: short stories, for every course.
      area('stories', '/library/stories', BookOpen),
      // FR-245: study by topic, for every course.
      area('topics', '/library/topics', Tags),
      // FR-248: study kanji by component, also only with character study.
      ...(characterStudy ? [area('byComponent', '/library/components', Component)] : []),
      // FR-250: the learner's study lists, for every course.
      {
        title: t('studyLists.title'),
        text: t('studyLists.landing'),
        to: '/library/lists',
        Icon: ListChecks,
      },
    ] satisfies Area[],
  };
  return (
    <>
      <PageTitle title={t('area.library')} />
      <h1>{t('area.library')}</h1>
      {/* FR-263: the most common errand, a word met somewhere, starts right here. */}
      <LookUp
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (word.trim()) navigate(`/library/dictionary?q=${encodeURIComponent(word.trim())}`);
        }}
      >
        <Input
          type="search"
          maxLength={100}
          value={word}
          aria-label={t('library.lookUp')}
          placeholder={t('library.lookUp')}
          onChange={(e) => setWord(e.target.value)}
        />
        <Button type="submit">{t('library.find')}</Button>
      </LookUp>
      {(['reference', 'explore'] as const).map((group) => (
        <Group key={group} aria-labelledby={`group-${group}`}>
          <h2 id={`group-${group}`}>{t(`library.groups.${group}`)}</h2>
          <Entries>
            {groups[group].map((entry) => (
              <li key={entry.to}>
                <Entry {...entry} />
              </li>
            ))}
          </Entries>
        </Group>
      ))}
      <PracticeModeEntries />
    </>
  );
}
