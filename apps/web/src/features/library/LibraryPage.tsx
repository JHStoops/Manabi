import { useContext, useEffect, useState } from 'react';
import { css, type Theme } from '@emotion/react';
import styled from '@emotion/styled';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LISTENING_EXERCISE_TYPES } from '@manabi/core';
import type { CoursePath, PracticeModeEntry } from '@manabi/core';
import { ActivePluginContext, useFeatures } from '../../state/plugins';
import { useApi, useSettings } from '../../state/session';
import { tapTarget } from '../../theme';
import { Button } from '../../ui';

// FR-241, IF-03: the Library landing page. One large tappable entry per area, stacked on phones
// and in columns from 768 px.

const Entries = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: ${({ theme }) => theme.spacing(3)};
  grid-template-columns: 1fr;
  @media (min-width: 768px) {
    grid-template-columns: repeat(2, 1fr);
  }
`;

const entryStyle = (theme: Theme) => css`
  ${tapTarget(theme)};
  display: block;
  box-sizing: border-box;
  height: 100%;
  padding: ${theme.spacing(4)};
  color: ${theme.colors.text};
  text-decoration: none;
  background: ${theme.colors.surface};
  border: 1px solid ${theme.colors.border};
  border-radius: ${theme.radii.medium};
  strong {
    display: block;
    font-size: ${theme.fontSizes.body};
  }
  span {
    color: ${theme.colors.textMuted};
    font-size: ${theme.fontSizes.small};
  }
`;

const Entry = styled(Link)(({ theme }) => entryStyle(theme));

const PracticeModes = styled.section`
  margin-top: ${({ theme }) => theme.spacing(6)};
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
  border: 0;
  margin: ${({ theme }) => theme.spacing(3)} 0;
  padding: 0;
  legend {
    padding: 0;
    margin-bottom: ${({ theme }) => theme.spacing(2)};
  }
`;

const Pick = styled.label`
  ${({ theme }) => tapTarget(theme)};
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing(2)};
  color: ${({ theme }) => theme.colors.text};
  input {
    flex: none;
    margin: ${({ theme }) => theme.spacing(1)} 0;
  }
  small {
    display: block;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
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
      <strong>{mode.title}</strong>
      <span>{mode.description}</span>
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
              {option.label}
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
    <PracticeModes aria-labelledby="practice-modes">
      <h2 id="practice-modes">{t('practiceModes.heading')}</h2>
      <Entries>
        {modes.map((mode) => (
          <li key={mode.id}>
            {mode.options.length > 0 ? (
              <PracticeModePicker mode={mode} courseId={activeCourseId!} />
            ) : (
              <Entry
                to={`/practice/${activeCourseId}/${encodeURIComponent(mode.id)}`}
                state={{ from: pathname }}
              >
                <strong>{mode.title}</strong>
                <span>{mode.description}</span>
              </Entry>
            )}
          </li>
        ))}
        {listening && (
          <li>
            <ListeningPicker courseId={activeCourseId} />
          </li>
        )}
      </Entries>
    </PracticeModes>
  );
}

export default function LibraryPage() {
  const { t } = useTranslation();
  const { characterStudy } = useFeatures();
  const areas = [
    // FR-101: the vocabulary list, for every course.
    { id: 'words' as const, to: '/library/words' },
    // FR-263: the full dictionary, for every course.
    { id: 'dictionary' as const, to: '/library/dictionary' },
    { id: 'grammar' as const, to: '/library/grammar' },
    // FR-245: study by topic, for every course.
    { id: 'topics' as const, to: '/library/topics' },
    // FR-253: short stories, for every course.
    { id: 'stories' as const, to: '/library/stories' },
    // FR-241: the Kanji area only for a course whose plugin has character study.
    ...(characterStudy ? [{ id: 'kanji' as const, to: '/library/kanji' }] : []),
    // FR-248: study kanji by component, also only with character study.
    ...(characterStudy ? [{ id: 'byComponent' as const, to: '/library/components' }] : []),
  ];
  return (
    <>
      <h1>{t('area.library')}</h1>
      <Entries>
        {areas.map(({ id, to }) => (
          <li key={id}>
            <Entry to={to}>
              <strong>{t(`library.${id}`)}</strong>
              <span>{t(`library.landing.${id}`)}</span>
            </Entry>
          </li>
        ))}
        {/* FR-250: the learner's study lists, for every course. */}
        <li>
          <Entry to="/library/lists">
            <strong>{t('studyLists.title')}</strong>
            <span>{t('studyLists.landing')}</span>
          </Entry>
        </li>
      </Entries>
      <PracticeModeEntries />
    </>
  );
}
