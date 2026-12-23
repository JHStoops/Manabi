import { useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Topic } from '@manabi/core';
import { apiErrorMessage } from '../auth/ui';
import { useApi, useSettings } from '../../state/session';
import { fieldEdge, panel, tapTarget } from '../../theme';
import { BackLink } from './BackLink';
import { PageTitle } from '../../state/pageTitle';

// FR-245: study by topic. The active course's topics as a grid, each with its icon and how many
// of its words the learner has learned; two columns on phones, more as the screen widens.

// Shared with the component list (FR-248).
export const Grid = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: ${({ theme }) => theme.spacing(3)};
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
`;

export const Card = styled(Link)`
  ${({ theme }) => tapTarget(theme)};
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(1)};
  box-sizing: border-box;
  height: 100%;
  padding: ${({ theme }) => theme.spacing(4)} ${({ theme }) => theme.spacing(3)};
  justify-content: center;
  color: ${({ theme }) => theme.colors.text};
  text-align: center;
  text-decoration: none;
  ${({ theme }) => panel(theme)};
  &:hover {
    border-color: ${({ theme }) => fieldEdge(theme)};
  }
  > span:first-of-type {
    font-size: 2.25rem;
    line-height: 1;
  }
  small {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }
`;

export default function TopicsPage() {
  const { t } = useTranslation();
  const api = useApi();
  const { activeCourseId } = useSettings();
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    api.GET('/api/v1/topics').then(
      (list) => current && setTopics(list.topics),
      (err) => current && setProblem(apiErrorMessage(t, err)),
    );
    return () => {
      current = false;
    };
  }, [api, t]);

  if (activeCourseId === null) return <p>{t('topics.noCourse')}</p>;
  if (problem) return <p role="alert">{problem}</p>;
  if (!topics) return <p>{t('app.loading')}</p>;
  const shown = topics.filter((topic) => topic.courseId === activeCourseId);

  return (
    <>
      <BackLink to="/library">{t('area.library')}</BackLink>
      <PageTitle title={t('topics.title')} />
      <h1>{t('topics.title')}</h1>
      {shown.length === 0 && <p>{t('topics.none')}</p>}
      <Grid>
        {shown.map((topic) => (
          <li key={topic.key}>
            <Card to={`/library/topics/${encodeURIComponent(topic.key)}`}>
              <span aria-hidden="true">{topic.icon}</span>
              <strong>{topic.title}</strong>
              <small>{t('topics.learned', { learned: topic.learned, total: topic.total })}</small>
            </Card>
          </li>
        ))}
      </Grid>
    </>
  );
}
