import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ApiClient } from '@manabi/api-client';
import { useApi } from '../state/session';
import { apiErrorMessage } from './auth/ui';

/**
 * Loads what a page shows, again whenever one of `deps` changes. Only the last load counts: an
 * answer that comes after the page moved on is dropped (#378).
 * `load` answers null when there is nothing to load yet.
 */
export function useLoaded<T>(
  load: (api: ApiClient) => Promise<T> | null,
  deps: readonly (string | number | null)[],
) {
  const { t } = useTranslation();
  const api = useApi();
  const [data, setData] = useState<T | null>(null);
  /** What went wrong, for the page to say. */
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setData(null);
    setProblem(null);
    load(api)?.then(
      (loaded) => current && setData(loaded),
      (err: unknown) => current && setProblem(apiErrorMessage(t, err)),
    );
    return () => {
      current = false;
    };
  }, [api, t, ...deps]);

  return { data, setData, problem, setProblem };
}
