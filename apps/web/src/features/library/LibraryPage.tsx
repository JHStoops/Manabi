import { useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { PracticeModeEntry } from '@manabi/core';
import { useFeatures } from '../../state/plugins';
import { useApi, useSettings } from '../../state/session';
import { tapTarget } from '../../theme';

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

const Entry = styled(Link)`
  ${({ theme }) => tapTarget(theme)};
  display: block;
  box-sizing: border-box;
  height: 100%;
  padding: ${({ theme }) => theme.spacing(4)};
  color: ${({ theme }) => theme.colors.text};
  text-decoration: none;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.medium};
  strong {
    display: block;
    font-size: ${({ theme }) => theme.fontSizes.body};
  }
  span {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }
`;

const PracticeModes = styled.section`
  margin-top: ${({ theme }) => theme.spacing(6)};
`;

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
  if (modes.length === 0) return null;
  return (
    <PracticeModes aria-labelledby="practice-modes">
      <h2 id="practice-modes">{t('practiceModes.heading')}</h2>
      <Entries>
        {modes.map((mode) => (
          <li key={mode.id}>
            <Entry
              to={`/practice/${activeCourseId}/${encodeURIComponent(mode.id)}`}
              state={{ from: pathname }}
            >
              <strong>{mode.title}</strong>
              <span>{mode.description}</span>
            </Entry>
          </li>
        ))}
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
    { id: 'grammar' as const, to: '/library/grammar' },
    // FR-245: study by topic, for every course.
    { id: 'topics' as const, to: '/library/topics' },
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
