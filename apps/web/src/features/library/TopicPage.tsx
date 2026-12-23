import { Actions } from './layout';
import { panel } from '../../theme';
import { useContext, useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TopicDetail } from '@manabi/core';
import { apiErrorMessage } from '../auth/ui';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { useApi } from '../../state/session';
import { BackLink } from './BackLink';
import { ItemTile } from './ItemTile';
import { Practice } from './PracticeLink';
import { PageTitle } from '../../state/pageTitle';

// FR-245: a topic's words with the learner's stages, and "Practise" to start a topic session.
// Words not learned yet can be practised too (owner decision on #288): the session teaches them.

// Shared with the component page (FR-248).
export const Words = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: ${({ theme }) => theme.spacing(2)};
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  li {
    ${({ theme }) => panel(theme)};
    padding: ${({ theme }) => theme.spacing(3)};
    border-radius: ${({ theme }) => theme.radii.medium};
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => theme.spacing(1)};
  }
  /* The item's tile gives its frame to the cell. */
  [data-stage-band] {
    padding: 0;
    border: 0;
    background: none;
  }
  a {
    color: inherit;
    text-decoration: none;
  }
  small {
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

export default function TopicPage() {
  const { t } = useTranslation();
  const api = useApi();
  const plugin = useContext(ActivePluginContext);
  const pluginStatus = useContext(ActivePluginStatusContext);
  const { key = '' } = useParams();
  const { pathname } = useLocation();
  const [topic, setTopic] = useState<TopicDetail | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setTopic(null);
    setProblem(null);
    api.GET('/api/v1/topics/{key}', { params: { path: { key } } }).then(
      (found) => current && setTopic(found),
      (err) => current && setProblem(apiErrorMessage(t, err)),
    );
    return () => {
      current = false;
    };
  }, [api, key, t]);

  if (problem) return <p role="alert">{problem}</p>;
  if (plugin === null && pluginStatus === 'none') return <p>{t('topics.noCourse')}</p>;
  if (pluginStatus === 'error') return <p role="alert">{t('app.courseLoadFailed')}</p>;
  if (!topic || !plugin) return <p>{t('app.loading')}</p>;

  return (
    <>
      <BackLink to="/library/topics">{t('topics.title')}</BackLink>
      <PageTitle title={topic.title} />
      <h1>
        <span aria-hidden="true">{topic.icon}</span> {topic.title}
      </h1>
      <p>{t('topics.learned', { learned: topic.learned, total: topic.total })}</p>
      {topic.words.some((w) => w.taught) ? (
        <Actions>
          <Practice to={`/topic/${encodeURIComponent(topic.key)}`} state={{ from: pathname }}>
            {t('topics.practise')}
          </Practice>
        </Actions>
      ) : (
        <p>{t('topics.nothingTaught')}</p>
      )}
      <Words aria-label={t('topics.words')}>
        {topic.words.map(({ item, stage }) => {
          // The plugin says how the item reads (FR-141), so this page stays language-neutral.
          const card = plugin.teachingCard(item, item.levelCode ?? '');
          return (
            <li key={item.key}>
              <ItemTile label={card.term} stage={stage} lang={plugin.code} />
              {card.meaning && <small>{card.meaning}</small>}
            </li>
          );
        })}
      </Words>
    </>
  );
}
