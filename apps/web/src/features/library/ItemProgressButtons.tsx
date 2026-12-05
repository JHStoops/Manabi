import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LibraryItemDetail } from '@manabi/core';
import { useApi } from '../../state/session';

/**
 * FR-116: on an item in the learner's reviews, send it back to stage 1 or retire it. The server
 * moves every facet and answers with them, so the page shows the new stage at once.
 */
export function ItemProgressButtons(props: {
  item: LibraryItemDetail;
  onChange: (item: LibraryItemDetail) => void;
}) {
  const { t } = useTranslation();
  const api = useApi();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const { item } = props;
  if (item.stage === null) return null;

  async function change(action: 'reset' | 'retire') {
    if (
      !window.confirm(
        t(action === 'reset' ? 'itemProgress.confirmReset' : 'itemProgress.confirmRetire'),
      )
    )
      return;
    setFailed(false);
    setBusy(true);
    try {
      const { facets } = await api.PATCH('/api/v1/items/{key}/progress', {
        params: { path: { key: item.key } },
        body: { action },
      });
      props.onChange({ ...item, facets, stage: action === 'reset' ? 1 : 8 });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <p>
      {item.stage !== 1 && (
        <button type="button" disabled={busy} onClick={() => void change('reset')}>
          {t('itemProgress.reset')}
        </button>
      )}{' '}
      {item.stage !== 8 && (
        <button type="button" disabled={busy} onClick={() => void change('retire')}>
          {t('itemProgress.retire')}
        </button>
      )}
      {failed && <span role="alert"> {t('itemProgress.failed')}</span>}
    </p>
  );
}
