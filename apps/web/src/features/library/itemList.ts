import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import type { DictionaryEntry, DictionaryQuery, LibraryItemsQuery, Page } from '@manabi/core';
import { useApi } from '../../state/session';
import { fieldStyle } from '../../ui';
import { apiErrorMessage } from '../auth/ui';

// The paged, server-filtered item lists of the Library (FR-075 kanji and kana grid, FR-101
// vocabulary list) and its dictionary lists (FR-263, FR-264): their search and filter bar, the
// course's levels, and the pages of a list.

export const PAGE_SIZE = 100;
export const SEARCH_DELAY_MS = 300;

export const Controls = styled.form`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: end;
  gap: ${({ theme }) => theme.spacing(3)};
  margin-bottom: ${({ theme }) => theme.spacing(5)};
  label {
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => theme.spacing(1)};
    font-size: ${({ theme }) => theme.fontSizes.small};
    font-weight: 500;
    color: ${({ theme }) => theme.colors.textMuted};
  }
  /* The search has the first line to itself on a phone, and most of the line beyond. */
  label:has([type='search']),
  > [role='group'] {
    grid-column: 1 / -1;
  }
  > [role='group'] {
    justify-self: start;
  }
  input,
  select {
    ${({ theme }) => fieldStyle(theme)};
    width: 100%;
    min-width: 0;
    font-weight: 400;
  }
  @media (min-width: 768px) {
    display: flex;
    flex-wrap: wrap;
    label:has([type='search']) {
      flex: 1 1 16rem;
    }
    > [role='group'] {
      flex: none;
    }
    input[type='number'],
    input[name='radical'] {
      width: 7rem;
    }
  }
`;

interface ListState<T> {
  /** The query the items belong to, as JSON. */
  forQuery: string;
  /**
   * Counts every 'start'. A response carries the generation it was asked in and is dropped
   * unless it still matches, even when a later round asked the very same query.
   */
  generation: number;
  items: T[];
  nextCursor: string | null;
  loading: boolean;
  problem: string | null;
}

type ListAction<T> =
  | { type: 'start'; forQuery: string }
  | { type: 'more' }
  | { type: 'page'; generation: number; items: T[]; nextCursor: string | null }
  | { type: 'failed'; generation: number; problem: string };

const initialList: ListState<never> = {
  forQuery: '',
  generation: 0,
  items: [],
  nextCursor: null,
  loading: true,
  problem: null,
};

function listReducer<T>(state: ListState<T>, action: ListAction<T>): ListState<T> {
  switch (action.type) {
    case 'start':
      return { ...initialList, forQuery: action.forQuery, generation: state.generation + 1 };
    case 'more':
      return { ...state, loading: true, problem: null };
    case 'page':
      if (action.generation !== state.generation) return state;
      return {
        ...state,
        items: [...state.items, ...action.items],
        nextCursor: action.nextCursor,
        loading: false,
      };
    case 'failed':
      if (action.generation !== state.generation) return state;
      return { ...state, loading: false, problem: action.problem };
  }
}

/** Waits until `value` has stopped changing for `ms`, so typing does not fire a search per key. */
export function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/** The course's levels in section order, for a level filter; empty until (or unless) loaded. */
export function useCourseLevels(courseId: number | null): string[] {
  const api = useApi();
  const [levels, setLevels] = useState<string[]>([]);
  useEffect(() => {
    if (courseId === null) return;
    let current = true;
    api.GET('/api/v1/courses/{id}/path', { params: { path: { id: String(courseId) } } }).then(
      (path) => current && setLevels([...new Set(path.sections.map((s) => s.levelCode))]),
      // Without the path the level filter only offers "all levels"; the list still works.
      () => current && setLevels([]),
    );
    return () => {
      current = false;
    };
  }, [api, courseId]);
  return levels;
}

/** The course items for `query` (null: none yet). */
export function useItemList(query: Omit<LibraryItemsQuery, 'cursor'> | null) {
  const api = useApi();
  const get = useCallback(
    (params: LibraryItemsQuery) => api.GET('/api/v1/items', { params: { query: params } }),
    [api],
  );
  return usePagedList(query, get);
}

/** The dictionary entries for `query` (null: none yet). */
export function useDictionaryList(query: Omit<DictionaryQuery, 'cursor'> | null) {
  const api = useApi();
  const get = useCallback(
    (params: DictionaryQuery): Promise<Page<DictionaryEntry>> =>
      api.GET('/api/v1/dictionary', { params: { query: params } }),
    [api],
  );
  return usePagedList(query, get);
}

/**
 * What `get` (stable between renders) gives for `query`, a page at a time. `loadMore` asks for the
 * next page once; after a failure it waits for `retry`.
 */
function usePagedList<Q extends { cursor?: string }, T>(
  query: Omit<Q, 'cursor'> | null,
  get: (query: Q) => Promise<Page<T>>,
) {
  const { t } = useTranslation();
  const [list, dispatch] = useReducer(listReducer<T>, initialList);
  // The page last asked for, as "generation:cursor", so one page is never requested twice.
  const requested = useRef('');
  const queryKey = JSON.stringify(query);

  const fetchPage = useCallback(
    (forQuery: string, generation: number, cursor: string | undefined) => {
      get({ ...(JSON.parse(forQuery) as Q), cursor }).then(
        (page) => dispatch({ type: 'page', generation, ...page }),
        (error) => dispatch({ type: 'failed', generation, problem: apiErrorMessage(t, error) }),
      );
    },
    [get, t],
  );

  // A new query starts a new generation; its first page is fetched once the reducer has it.
  useEffect(() => {
    if (queryKey !== 'null') dispatch({ type: 'start', forQuery: queryKey });
  }, [queryKey]);
  useEffect(() => {
    if (list.generation === 0 || list.items.length > 0 || !list.loading) return;
    const key = `${list.generation}:`;
    if (requested.current === key) return;
    requested.current = key;
    fetchPage(list.forQuery, list.generation, undefined);
  }, [list.generation, list.forQuery, list.items.length, list.loading, fetchPage]);

  /** The next page, or after a failure the page that failed. */
  const fetchNext = useCallback(() => {
    if (list.loading || list.nextCursor === null) return;
    requested.current = `${list.generation}:${list.nextCursor}`;
    dispatch({ type: 'more' });
    fetchPage(list.forQuery, list.generation, list.nextCursor);
  }, [list.loading, list.nextCursor, list.generation, list.forQuery, fetchPage]);

  const loadMore = useCallback(() => {
    // A failed page waits for the learner's Retry instead of being asked for in a loop.
    if (list.problem || requested.current === `${list.generation}:${list.nextCursor}`) return;
    fetchNext();
  }, [list.problem, list.generation, list.nextCursor, fetchNext]);

  const retry = () => {
    if (list.items.length === 0) {
      // The first page failed: ask for it again in a fresh generation.
      dispatch({ type: 'start', forQuery: list.forQuery });
    } else fetchNext();
  };

  return { list, loadMore, retry };
}
