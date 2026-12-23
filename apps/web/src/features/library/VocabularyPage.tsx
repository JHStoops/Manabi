import { useContext, useState } from 'react';
import styled from '@emotion/styled';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { STAGE_BANDS } from '@manabi/core';
import type { LanguagePlugin, LibraryItem, LibraryItemsQuery, StageBand } from '@manabi/core';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { useSettings } from '../../state/session';
import { Button } from '../../ui';
import { panel, tapTarget } from '../../theme';
import { AddToList } from './AddToList';
import { BackLink } from './BackLink';
import { LIBRARY_SECTION, cardItem } from './cardItem';
import { ItemTile } from './ItemTile';
import {
  Controls,
  PAGE_SIZE,
  SEARCH_DELAY_MS,
  useCourseLevels,
  useDebounced,
  useItemList,
} from './itemList';
import { VirtualGrid } from './VirtualGrid';
import { PageTitle } from '../../state/pageTitle';

// FR-101, FR-102: every word in the course as a row with its reading, first meaning and the
// learner's stage, searched by the word, its reading or an English meaning and filtered by level
// and stage. The server searches and filters (GET /items?type=word); the list is windowed.

// FR-250: the row's link and its "Add to list" sit side by side.
const Cell = styled.div`
  display: flex;
  ${({ theme }) => panel(theme)};
  align-items: center;
  gap: ${({ theme }) => theme.spacing(2)};
  height: 100%;
  padding: 0 ${({ theme }) => theme.spacing(3)} 0 ${({ theme }) => theme.spacing(1)};
  border-radius: ${({ theme }) => theme.radii.medium};
`;

const Row = styled(Link)`
  ${({ theme }) => tapTarget(theme)};
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(3)};
  height: 100%;
  color: inherit;
  text-decoration: none;
  /* The word's tile gives its frame to the row. */
  > [data-stage-band] {
    flex: 0 1 auto;
    border: 0;
    background: none;
  }
  > span:last-child {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  small {
    color: ${({ theme }) => theme.colors.textMuted};
    /* Two lines, so wider letter spacing hides nothing one line held (WCAG 1.4.12). */
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    line-height: 1.3;
  }
`;

// One row per line, whatever the width.
const ROW_HEIGHT = 72;
const MIN_ROW_WIDTH = 10_000;
const GAP = 8;

interface Filters {
  level: string;
  stage: StageBand | '';
}

/** The `GET /items` query for the list's filters and search; empty ones are left out. */
export function wordsQuery(
  courseId: number,
  filters: Filters,
  q: string,
): Omit<LibraryItemsQuery, 'cursor'> {
  return {
    courseId,
    type: 'word',
    limit: PAGE_SIZE,
    level: filters.level || undefined,
    stage: filters.stage || undefined,
    q: q.trim() || undefined,
  };
}

// What a row shows, read by the course plugin (#368, as WordPage): the term, its reading (null
// when it is its own) and its first meaning. Without a plugin, just the item's key.
function rowOf(plugin: LanguagePlugin | null, item: LibraryItem) {
  if (!plugin) return { term: item.key, reading: null, meaning: null };
  const card = plugin.teachingCard(cardItem(item), LIBRARY_SECTION);
  return {
    term: card.term,
    reading: card.reading,
    meaning: card.senses?.[0]?.meanings[0] ?? card.meaning,
  };
}

export default function VocabularyPage() {
  const { t } = useTranslation();
  const { activeCourseId } = useSettings();
  const plugin = useContext(ActivePluginContext);
  const pluginStatus = useContext(ActivePluginStatusContext);
  const [filters, setFilters] = useState<Filters>({ level: '', stage: '' });
  const [search, setSearch] = useState('');
  const q = useDebounced(search, SEARCH_DELAY_MS);
  const levels = useCourseLevels(activeCourseId);
  const query = activeCourseId === null ? null : wordsQuery(activeCourseId, filters, q);
  const { list, loadMore, retry } = useItemList(query);

  if (activeCourseId === null) return <p>{t('words.noCourse')}</p>;
  // Rows carry the course language (`lang`), so wait for the plugin; a failed load says so.
  if (pluginStatus === 'error') return <p role="alert">{t('app.courseLoadFailed')}</p>;
  if (pluginStatus === 'loading') return <p>{t('app.loading')}</p>;

  const set = (patch: Partial<Filters>) => setFilters({ ...filters, ...patch });
  const lang = plugin?.code;

  return (
    <>
      <BackLink to="/library">{t('area.library')}</BackLink>
      <PageTitle title={t('words.title')} />
      <h1>{t('words.title')}</h1>
      <Controls role="search" onSubmit={(e) => e.preventDefault()}>
        <label>
          {t('characters.search')}
          <input
            type="search"
            maxLength={100}
            value={search}
            placeholder={t('words.searchHint')}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          {t('characters.level')}
          <select value={filters.level} onChange={(e) => set({ level: e.target.value })}>
            <option value="">{t('characters.allLevels')}</option>
            {levels.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('characters.stage')}
          <select
            value={filters.stage}
            onChange={(e) => set({ stage: e.target.value as StageBand | '' })}
          >
            <option value="">{t('characters.allStages')}</option>
            {(Object.keys(STAGE_BANDS) as StageBand[]).map((band) => (
              <option key={band} value={band}>
                {t(`stage.${band}`)}
              </option>
            ))}
          </select>
        </label>
      </Controls>

      {list.problem && (
        <p role="alert">
          {list.problem}{' '}
          <Button type="button" variant="secondary" onClick={retry}>
            {t('characters.retry')}
          </Button>
        </p>
      )}
      {list.generation > 0 && !list.loading && !list.problem && list.items.length === 0 && (
        <p>{t('words.none')}</p>
      )}
      <VirtualGrid
        items={list.items}
        itemKey={(item) => item.key}
        label={t('words.title')}
        minCellWidth={MIN_ROW_WIDTH}
        cellHeight={ROW_HEIGHT}
        gap={GAP}
        onNearEnd={loadMore}
        renderItem={(item) => {
          const { term, reading, meaning } = rowOf(plugin, item);
          return (
            <Cell>
              <Row to={`/library/words/${encodeURIComponent(item.key)}`}>
                <ItemTile label={term} stage={item.stage} lang={lang} />{' '}
                <span>
                  {reading && <span lang={lang}>{reading}</span>}{' '}
                  {meaning && <small>{meaning}</small>}
                </span>
              </Row>
              <AddToList itemKey={item.key} label={term} compact />
            </Cell>
          );
        }}
      />
      {list.generation > 0 && list.loading && <p>{t('app.loading')}</p>}
    </>
  );
}
