import { Actions } from './layout';
import { panel } from '../../theme';
import { useContext, useEffect, useState, useRef } from 'react';
import styled from '@emotion/styled';
import { useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { StudyListDetail } from '@manabi/core';
import { apiErrorMessage } from '../auth/ui';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { useApi } from '../../state/session';
import { Button, MixedText, VisuallyHidden } from '../../ui';
import { BackLink } from './BackLink';
import { ItemTile } from './ItemTile';
import { Practice } from './PracticeLink';
import { PageTitle } from '../../state/pageTitle';

// FR-250: a study list's items with the learner's stages, and "Practise" to start a list session.
// Owner decision on #293 (2026-12-07): practice uses learned items only, so an item not learned
// yet says where the path teaches it.

const Items = styled.ul`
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
  /* Remove sits at the bottom of every cell, so the buttons line up across a row. */
  li > button {
    margin-top: auto;
    align-self: flex-start;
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

export default function StudyListPage() {
  const { t } = useTranslation();
  const api = useApi();
  // shortcut: the active course's plugin renders the items, not the list's course's; only one
  // language exists today, look the plugin up from list.courseId when a second one ships.
  const plugin = useContext(ActivePluginContext);
  const pluginStatus = useContext(ActivePluginStatusContext);
  const { id = '' } = useParams();
  const { pathname } = useLocation();
  const [list, setList] = useState<StudyListDetail | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setList(null);
    setProblem(null);
    api.GET('/api/v1/study-lists/{id}', { params: { path: { id } } }).then(
      (found) => current && setList(found),
      (err) => current && setProblem(apiErrorMessage(t, err)),
    );
    return () => {
      current = false;
    };
  }, [api, id, t]);

  if (!list) return problem ? <p role="alert">{problem}</p> : <p>{t('app.loading')}</p>;
  if (pluginStatus === 'error') return <p role="alert">{t('app.courseLoadFailed')}</p>;
  if (!plugin) return <p>{t('app.loading')}</p>;

  const remove = (itemKey: string) => {
    setProblem(null);
    api
      .DELETE('/api/v1/study-lists/{id}/items/{itemKey}', { params: { path: { id, itemKey } } })
      // Refetched, so the counts follow what practice can use.
      .then(() => api.GET('/api/v1/study-lists/{id}', { params: { path: { id } } }))
      .then(
        (left) => {
          setList(left);
          // The item's button is gone; go on from the top of the list.
          heading.current?.focus();
        },
        (err) => setProblem(apiErrorMessage(t, err)),
      );
  };
  // Practice needs a lesson that teaches the item, so the server's count is the one to trust.
  const learned = list.learnedCount;

  return (
    <>
      <BackLink to="/library/lists">{t('studyLists.title')}</BackLink>
      <PageTitle title={list.name} />
      <h1 ref={heading} tabIndex={-1}>
        {list.name}
      </h1>
      <p>{t('studyLists.counts', { count: list.items.length, learned })}</p>
      {learned > 0 ? (
        <Actions>
          <Practice to={`/study-list/${list.id}`} state={{ from: pathname }}>
            {t('studyLists.practise')}
          </Practice>
        </Actions>
      ) : (
        <p>
          <Button type="button" variant="secondary" disabled aria-describedby="nothing-learned">
            {t('studyLists.practise')}
          </Button>{' '}
          <span id="nothing-learned">{t('studyLists.nothingLearned')}</span>
        </p>
      )}
      {problem && <p role="alert">{problem}</p>}
      {list.items.length === 0 && <p>{t('studyLists.empty')}</p>}
      <Items aria-label={t('studyLists.items')}>
        {list.items.map(({ item, stage, learned: isLearned, taughtIn }) => {
          // The plugin says how the item reads (FR-141), so this page stays language-neutral.
          const card = plugin.teachingCard(item, item.levelCode ?? '');
          return (
            <li key={item.key}>
              <ItemTile label={card.term} stage={stage} lang={plugin.code} />
              {card.meaning && <small>{card.meaning}</small>}
              {!isLearned && (
                <small>
                  <strong>{t('studyLists.notLearned')}</strong>{' '}
                  <MixedText
                    text={
                      taughtIn
                        ? t('studyLists.taughtIn', {
                            level: taughtIn.levelCode,
                            unit: taughtIn.unitTitle,
                            lesson: taughtIn.lessonTitle,
                          })
                        : t('studyLists.notTaught')
                    }
                  />
                </small>
              )}
              <Button type="button" variant="quiet" onClick={() => remove(item.key)}>
                <span aria-hidden="true">{t('studyLists.remove')}</span>
                <VisuallyHidden>
                  <MixedText
                    text={t('studyLists.removeItem', { item: card.term })}
                    lang={plugin.code}
                  />
                </VisuallyHidden>
              </Button>
            </li>
          );
        })}
      </Items>
    </>
  );
}
