import { ChevronRight } from 'lucide-react';
import { LinkRows } from './layout';
import { useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { StorySummary } from '@manabi/core';
import { apiErrorMessage } from '../auth/ui';
import { useApi, useSettings } from '../../state/session';
import { tapTarget } from '../../theme';
import { BackLink } from './BackLink';
import { PageTitle } from '../../state/pageTitle';

// FR-253: the active course's stories by level, in path order, each with its progress. Nothing is
// locked: a story beyond the learner's path is readable and marked (as the grammar reference).

const Story = styled(Link)`
  ${({ theme }) => tapTarget(theme)};
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(4)};
  padding: ${({ theme }) => theme.spacing(3)} ${({ theme }) => theme.spacing(4)};
  color: ${({ theme }) => theme.colors.text};
  text-decoration: none;
  > span:first-of-type {
    font-size: 1.75rem;
    line-height: 1;
  }
  > div {
    flex: 1;
    min-width: 0;
  }
  strong {
    display: block;
    font-weight: 600;
  }
  &:hover strong {
    text-decoration: underline;
    text-underline-offset: 0.2em;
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
      <PageTitle title={t('stories.title')} />
      <h1>{t('stories.title')}</h1>
      {groups.size === 0 && <p>{t('stories.none')}</p>}
      {[...groups].map(([level, list]) => (
        <section key={level}>
          <h2>{level}</h2>
          <LinkRows>
            {list.map((story) => (
              <li key={story.key}>
                <Story to={`/library/stories/${encodeURIComponent(story.key)}`}>
                  {story.icon && <span aria-hidden="true">{story.icon}</span>}
                  <div>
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
                    {story.beyond && <em>{` · ${t('stories.beyondTag')}`}</em>}
                  </div>
                  <ChevronRight size={20} aria-hidden="true" />
                </Story>
              </li>
            ))}
          </LinkRows>
        </section>
      ))}
    </>
  );
}
