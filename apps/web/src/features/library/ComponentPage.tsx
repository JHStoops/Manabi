import { Actions } from './layout';
import { useContext, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { ComponentDetail } from '@manabi/core';
import { apiErrorMessage } from '../auth/ui';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { useApi, useSettings } from '../../state/session';
import { BackLink } from './BackLink';
import { ItemTile } from './ItemTile';
import { Practice } from './PracticeLink';
import { Words } from './TopicPage';
import { PageTitle } from '../../state/pageTitle';
import { MixedText, VisuallyHidden } from '../../ui';

// FR-248: a component's family in the active course, with name, meaning and the learner's stages,
// and "Practise" to start a component session. Kanji not learned yet can be practised too (owner
// decision on #294): the session teaches them. FR-241: only with character study.

export default function ComponentPage() {
  const { t } = useTranslation();
  const api = useApi();
  const { activeCourseId } = useSettings();
  const plugin = useContext(ActivePluginContext);
  const pluginStatus = useContext(ActivePluginStatusContext);
  const { component = '' } = useParams();
  const { pathname } = useLocation();
  const [detail, setDetail] = useState<ComponentDetail | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    setDetail(null);
    setProblem(null);
    if (activeCourseId === null) return;
    let current = true;
    api
      .GET('/api/v1/courses/{id}/components/{component}', {
        params: { path: { id: String(activeCourseId), component } },
      })
      .then(
        (found) => current && setDetail(found),
        (err) => current && setProblem(apiErrorMessage(t, err)),
      );
    return () => {
      current = false;
    };
  }, [api, activeCourseId, component, t]);

  if (activeCourseId === null) return <p>{t('components.noCourse')}</p>;
  if (problem) return <p role="alert">{problem}</p>;
  if (pluginStatus === 'error') return <p role="alert">{t('app.courseLoadFailed')}</p>;
  if (pluginStatus === 'none') return <p>{t('characters.unavailable')}</p>;
  if (!detail || !plugin) return <p>{t('app.loading')}</p>;
  if (!plugin.features.characterStudy) return <p>{t('characters.unavailable')}</p>;

  return (
    <>
      <BackLink to="/library/components">{t('components.title')}</BackLink>
      <PageTitle title={[detail.component, detail.meaning].filter(Boolean).join(' ')} />
      <h1>
        <span lang={plugin.code}>{detail.component}</span>
        {detail.name && detail.meaning && (
          <>
            {' '}
            <MixedText
              text={t('components.named', { name: detail.name, meaning: detail.meaning })}
            />
          </>
        )}
      </h1>
      <p>{t('components.learned', { learned: detail.learned, total: detail.total })}</p>
      {detail.members.some((m) => m.taught) ? (
        <Actions>
          <Practice
            to={`/component/${activeCourseId}/${encodeURIComponent(detail.component)}`}
            state={{ from: pathname }}
          >
            {t('components.practise')}
          </Practice>
        </Actions>
      ) : (
        <p>{t('components.nothingTaught')}</p>
      )}
      <Words aria-label={t('components.members')}>
        {detail.members.map(({ item, stage }) => {
          // The plugin says how the item reads (FR-141), so this page stays language-neutral.
          const card = plugin.teachingCard(item, item.levelCode ?? '');
          return (
            <li key={item.key}>
              <Link to={`/library/${item.type}/${encodeURIComponent(item.key)}`}>
                <ItemTile label={card.term} stage={stage} lang={plugin.code} />{' '}
                <VisuallyHidden>{card.meaning}</VisuallyHidden>
              </Link>
              {card.meaning && <small aria-hidden="true">{card.meaning}</small>}
              {item.levelCode && <small>{item.levelCode}</small>}
            </li>
          );
        })}
      </Words>
    </>
  );
}
