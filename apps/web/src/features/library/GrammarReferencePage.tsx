import { ChevronRight } from 'lucide-react';
import { MixedText, Segmented } from '../../ui';
import { BackLink } from './BackLink';
import { Controls } from './itemList';
import { LinkRows } from './layout';
import { useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LibraryItem } from '@manabi/core';
import { useApi, useSettings } from '../../state/session';
import { tapTarget } from '../../theme';
import { apiErrorMessage } from '../auth/ui';
import { grammarOf } from './grammar';
import { PageTitle } from '../../state/pageTitle';

// FR-092: every grammar point by level or theme, searchable by pattern and English meaning;
// points the learner has not reached are readable and marked.

const Point = styled(Link)`
  ${({ theme }) => tapTarget(theme)};
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(3)};
  padding: ${({ theme }) => theme.spacing(3)} ${({ theme }) => theme.spacing(4)};
  color: ${({ theme }) => theme.colors.text};
  text-decoration: none;
  > div {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 2px;
  }
  &:hover strong {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  @media (min-width: 768px) {
    > div {
      grid-template-columns: 14rem minmax(0, 1fr);
      align-items: baseline;
      gap: ${({ theme }) => theme.spacing(4)};
    }
  }
`;

type Grouping = 'level' | 'theme';

export default function GrammarReferencePage() {
  const { t } = useTranslation();
  const api = useApi();
  const { activeCourseId } = useSettings();
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [grouping, setGrouping] = useState<Grouping>('level');
  const [items, setItems] = useState<LibraryItem[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // Fetch ~300 ms after typing stops.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    if (activeCourseId === null) return;
    let current = true;
    setProblem(null);
    // shortcut: every page fetched in turn; fine for a few hundred points. Search on the
    // server if a course passes 500 points.
    (async () => {
      const all: LibraryItem[] = [];
      let cursor: string | undefined;
      do {
        const query = {
          courseId: activeCourseId,
          type: 'grammar',
          limit: 100,
          q: debouncedQ.trim() || undefined,
          cursor,
        };
        const page = await api.GET('/api/v1/items', { params: { query } });
        all.push(...page.items);
        cursor = page.nextCursor ?? undefined;
      } while (cursor);
      if (current) setItems(all);
    })().catch((err: unknown) => {
      if (!current) return;
      setItems(null);
      setProblem(apiErrorMessage(t, err));
    });
    return () => {
      current = false;
    };
  }, [api, activeCourseId, debouncedQ, t]);

  if (activeCourseId === null) return <p>{t('grammar.noCourse')}</p>;

  const groups = new Map<string, LibraryItem[]>();
  for (const item of items ?? []) {
    const keys =
      grouping === 'level'
        ? [item.levelCode ?? t('grammar.noLevel')]
        : grammarOf(item).themes.length > 0
          ? grammarOf(item).themes
          : [t('grammar.noTheme')];
    for (const key of keys) groups.set(key, [...(groups.get(key) ?? []), item]);
  }

  // Levels keep the course's item order (it follows the section order); themes sort by name.
  // shortcut: an item reordered out of section order can misplace a level; sort by section position if so.
  const ordered =
    grouping === 'theme' ? [...groups].sort(([a], [b]) => a.localeCompare(b)) : [...groups];

  return (
    <>
      <BackLink to="/library">{t('area.library')}</BackLink>
      <PageTitle title={t('grammar.title')} />
      <h1>{t('grammar.title')}</h1>
      <Controls role="search" onSubmit={(e) => e.preventDefault()}>
        <label>
          {t('characters.search')}
          <input
            type="search"
            aria-label={t('grammar.search')}
            placeholder={t('grammar.search')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <Segmented role="group" aria-label={t('grammar.title')}>
          {(['level', 'theme'] as const).map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={grouping === g}
              onClick={() => setGrouping(g)}
            >
              {t(`grammar.groupBy.${g}`)}
            </button>
          ))}
        </Segmented>
      </Controls>
      {problem && <p role="alert">{problem}</p>}
      {items === null && !problem && <p>{t('app.loading')}</p>}
      {items?.length === 0 && <p>{t('grammar.none')}</p>}
      {ordered.map(([group, points]) => (
        <section key={group}>
          <h2>{group}</h2>
          <LinkRows>
            {points.map((item) => {
              const { pattern, meaning } = grammarOf(item);
              return (
                <li key={item.key}>
                  <Point to={`/library/grammar/${encodeURIComponent(item.key)}`}>
                    <div>
                      <strong>
                        <MixedText text={pattern} />
                      </strong>
                      <span>
                        <MixedText text={meaning ?? ''} />
                        {item.stage === null && <em> {t('grammar.notYetLearnedTag')}</em>}
                      </span>
                    </div>
                    <ChevronRight size={20} aria-hidden="true" />
                  </Point>
                </li>
              );
            })}
          </LinkRows>
        </section>
      ))}
    </>
  );
}
