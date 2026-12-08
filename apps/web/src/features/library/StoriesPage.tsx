import { useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { StorySummary } from '@manabi/core';
import { apiErrorMessage } from '../auth/ui';
import { useApi, useSettings } from '../../state/session';
import { tapTarget } from '../../theme';
import { BackLink } from './BackLink';

// FR-253: the active course's stories by level, in path order, each with its progress. Nothing is
// locked: a story beyond the learner's path is readable and marked (as the grammar reference).

const List = styled.ul`
  list-style: none;
  margin: 0 0 ${({ theme }) => theme.spacing(4)};
  padding: 0;
  li a {
    ${({ theme }) => tapTarget(theme)};
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: ${({ theme }) => theme.spacing(1)} ${({ theme }) => theme.spacing(2)};
    padding: ${({ theme }) => theme.spacing(2)} 0;
  }
  small {
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

export default function StoriesPage() {
  const { t } = useTranslation();
  const api = useApi();
  const { activeCourseId } = useSettings();
  const [stories, setStories] = useState<StorySummary[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    api.GET('/api/v1/stories').then(
      (list) => current && setStories(list.stories),
      (err) => current && setProblem(apiErrorMessage(t, err)),
    );
    return () => {
      current = false;
    };
  }, [api, t]);

  if (activeCourseId === null) return <p>{t('stories.noCourse')}</p>;
  if (problem) return <p role="alert">{problem}</p>;
  if (!stories) return <p>{t('app.loading')}</p>;

  // The list is in path order, so levels come out in order.
  const groups = new Map<string, StorySummary[]>();
  for (const story of stories.filter((s) => s.courseId === activeCourseId)) {
    groups.set(story.levelCode, [...(groups.get(story.levelCode) ?? []), story]);
  }

  return (
    <>
      <BackLink to="/library">{t('area.library')}</BackLink>
      <h1>{t('stories.title')}</h1>
      {groups.size === 0 && <p>{t('stories.none')}</p>}
      {[...groups].map(([level, list]) => (
        <section key={level}>
          <h2>{level}</h2>
          <List>
            {list.map((story) => (
              <li key={story.key}>
                <Link to={`/library/stories/${encodeURIComponent(story.key)}`}>
                  {story.icon && <span aria-hidden="true">{story.icon}</span>}
                  <strong>{story.title}</strong>
                  <small>
                    {story.position >= story.sentenceCount
                      ? t('stories.status.done')
                      : story.position > 0
                        ? t('stories.status.progress', {
                            position: story.position,
                            total: story.sentenceCount,
                          })
                        : t('stories.status.new')}
                  </small>
                  {story.beyond && <em>{t('stories.beyondTag')}</em>}
                </Link>
              </li>
            ))}
          </List>
        </section>
      ))}
    </>
  );
}
