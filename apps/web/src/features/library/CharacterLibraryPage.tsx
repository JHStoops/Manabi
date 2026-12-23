import { Button, MixedText, Segmented, VisuallyHidden } from '../../ui';
import { useContext, useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CHARACTER_PRACTICE_MIN, STAGE_BANDS } from '@manabi/core';
import type { CharacterScriptEntry, LibraryItem, LibraryItemsQuery, StageBand } from '@manabi/core';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { useApi, useSettings } from '../../state/session';
import { tapTarget } from '../../theme';
import { BackLink } from './BackLink';
import { Practice } from './PracticeLink';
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

// FR-075, FR-102, Product Spec section 5 (Kanji library): every kanji in the course, or every
// kana, as tiles showing the learner's stage; filtered by level, stroke count, radical and stage,
// and searched by character, meaning or reading. The server filters and searches (GET /items).
// FR-241: the Library shows the entry here only when the course plugin has character study.

/** FR-252: a row of scripts to practise, above the filters so it is met before the long grid. */
const Practising = styled.section`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(2)} ${({ theme }) => theme.spacing(3)};
  margin-bottom: ${({ theme }) => theme.spacing(5)};
  h2 {
    flex-basis: 100%;
    margin: 0;
    font-size: ${({ theme }) => theme.fontSizes.body};
  }
  p,
  a {
    margin: 0;
  }
  p {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }
`;

const Cell = styled(Link)`
  ${({ theme }) => tapTarget(theme)};
  display: block;
  position: relative;
  height: 100%;
  color: inherit;
  text-decoration: none;
  border-radius: ${({ theme }) => theme.radii.medium};
`;

// Cell sizes for the windowed grid: three columns fit a 360 px phone.
const CELL_WIDTH = 88;
const CELL_HEIGHT = 104;
const GAP = 8;

export type Kind = 'kanji' | 'kana';

interface Filters {
  level: string;
  strokeCount: string;
  radical: string;
  stage: StageBand | '';
}

const noFilters: Filters = { level: '', strokeCount: '', radical: '', stage: '' };

/**
 * The `GET /items` query for the grid's filters; filters a kind lacks, and a stroke count that is
 * not a whole number from 1 to 100 (the field shows it as invalid), are left out.
 */
export function itemsQuery(
  courseId: number,
  kind: Kind,
  filters: Filters,
  q: string,
): Omit<LibraryItemsQuery, 'cursor'> {
  const strokes = Number(filters.strokeCount);
  const kanji = kind === 'kanji';
  return {
    courseId,
    type: kind,
    limit: PAGE_SIZE,
    level: filters.level || undefined,
    strokeCount:
      kanji &&
      filters.strokeCount !== '' &&
      Number.isInteger(strokes) &&
      strokes >= 1 &&
      strokes <= 100
        ? strokes
        : undefined,
    radical: (kanji && filters.radical.trim()) || undefined,
    stage: filters.stage || undefined,
    q: q.trim() || undefined,
  };
}

// The item data the tiles read; the imported data is authoritative (see KanjiDetailPage).
const characterOf = (item: LibraryItem) =>
  item.data as unknown as { character: string; meanings?: string[]; romaji?: string };

export default function CharacterLibraryPage() {
  const { t } = useTranslation();
  const api = useApi();
  const { pathname } = useLocation();
  const { activeCourseId } = useSettings();
  // FR-252: the plugin's scripts to practise; a failed load shows no section.
  const [scripts, setScripts] = useState<CharacterScriptEntry[]>([]);
  useEffect(() => {
    setScripts([]);
    if (activeCourseId === null) return;
    let current = true;
    api
      .GET('/api/v1/courses/{id}/character-practice', {
        params: { path: { id: String(activeCourseId) } },
      })
      .then(
        (list) => current && setScripts(list.scripts),
        () => undefined,
      );
    return () => {
      current = false;
    };
  }, [api, activeCourseId]);
  const plugin = useContext(ActivePluginContext);
  const pluginStatus = useContext(ActivePluginStatusContext);
  const [kind, setKind] = useState<Kind>('kanji');
  const [filters, setFilters] = useState<Filters>(noFilters);
  const [search, setSearch] = useState('');
  const q = useDebounced(search, SEARCH_DELAY_MS);
  const levels = useCourseLevels(activeCourseId);
  const query = activeCourseId === null ? null : itemsQuery(activeCourseId, kind, filters, q);
  const { list, loadMore, retry } = useItemList(query);

  // FR-241: only a course whose plugin has character study has this screen. With no plugin at all
  // (no active course or an unknown plugin) it is off, and a failed course load says so; never
  // "Loading…" forever.
  if (plugin === null && pluginStatus === 'none')
    return <p>{t(activeCourseId === null ? 'characters.noCourse' : 'characters.unavailable')}</p>;
  if (plugin === null && pluginStatus === 'error')
    return <p role="alert">{t('app.courseLoadFailed')}</p>;
  if (plugin === null) return <p>{t('app.loading')}</p>;
  if (!plugin.features.characterStudy) return <p>{t('characters.unavailable')}</p>;

  const set = (patch: Partial<Filters>) => setFilters({ ...filters, ...patch });
  const gloss = (item: LibraryItem) => {
    const c = characterOf(item);
    return item.type === 'kanji' ? c.meanings?.[0] : c.romaji;
  };
  const tile = (item: LibraryItem) => (
    <ItemTile
      label={characterOf(item).character}
      stage={item.stage}
      lang={plugin.code}
      variant="grid"
    />
  );

  return (
    <>
      <BackLink to="/library">{t('area.library')}</BackLink>
      <PageTitle title={t(`characters.title.${kind}`)} />
      <h1>{t(`characters.title.${kind}`)}</h1>
      {/* FR-252: practise a script's learned characters; the title is the plugin's, as given. */}
      {scripts.length > 0 && (
        <Practising aria-labelledby="character-practice">
          <h2 id="character-practice">{t('characterPractice.heading')}</h2>
          {scripts.map((script) =>
            script.learned < CHARACTER_PRACTICE_MIN ? (
              <p key={script.id}>
                <Button type="button" variant="secondary" disabled>
                  <span>
                    <MixedText text={script.title} />
                  </span>
                </Button>{' '}
                {t('characterPractice.needMore', { min: CHARACTER_PRACTICE_MIN })}
              </p>
            ) : (
              <Practice
                key={script.id}
                to={`/characters/${activeCourseId}/${encodeURIComponent(script.id)}`}
                state={{ from: pathname }}
              >
                <span>
                  <MixedText text={script.title} />
                </span>
              </Practice>
            ),
          )}
        </Practising>
      )}
      <Controls role="search" onSubmit={(e) => e.preventDefault()}>
        <Segmented role="group" aria-label={t('area.library')}>
          {(['kanji', 'kana'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
              {t(`characters.kind.${k}`)}
            </button>
          ))}
        </Segmented>
        <label>
          {t('characters.search')}
          <input
            type="search"
            maxLength={100}
            value={search}
            placeholder={t(`characters.searchHint.${kind}`)}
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
        {kind === 'kanji' && (
          <>
            <label>
              {t('characters.strokeCount')}
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                step={1}
                aria-invalid={filters.strokeCount !== '' && query?.strokeCount === undefined}
                value={filters.strokeCount}
                onChange={(e) => set({ strokeCount: e.target.value })}
              />
            </label>
            <label>
              {t('characters.radical')}
              <input
                name="radical"
                lang={plugin.code}
                maxLength={8}
                value={filters.radical}
                onChange={(e) => set({ radical: e.target.value })}
              />
            </label>
          </>
        )}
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
      {/* FR-248: a radical filter leads to that component's page and practice. */}
      {query?.radical && (
        <p>
          <Link to={`/library/components/${encodeURIComponent(query.radical)}`}>
            <MixedText text={t('components.studyLink', { component: query.radical })} />
          </Link>
        </p>
      )}

      {list.problem && (
        <p role="alert">
          {list.problem}{' '}
          <Button type="button" variant="secondary" onClick={retry}>
            {t('characters.retry')}
          </Button>
        </p>
      )}
      {list.generation > 0 && !list.loading && !list.problem && list.items.length === 0 && (
        <p>{t('characters.none')}</p>
      )}
      <VirtualGrid
        items={list.items}
        itemKey={(item) => item.key}
        label={t(`characters.title.${kind}`)}
        minCellWidth={CELL_WIDTH}
        cellHeight={CELL_HEIGHT}
        gap={GAP}
        onNearEnd={loadMore}
        renderItem={(item) => (
          <Cell to={`/library/${item.type}/${encodeURIComponent(item.key)}`}>
            {tile(item)} <VisuallyHidden>{gloss(item)}</VisuallyHidden>
          </Cell>
        )}
      />
      {list.generation > 0 && list.loading && <p>{t('app.loading')}</p>}
    </>
  );
}
