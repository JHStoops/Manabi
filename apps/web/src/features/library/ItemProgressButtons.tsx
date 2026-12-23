import styled from '@emotion/styled';
import { Button, VisuallyHidden } from '../../ui';
import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { LibraryItemDetail } from '@manabi/core';
import { useApi } from '../../state/session';

const Row = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
`;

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
  const [done, setDone] = useState('');
  const row = useRef<HTMLSpanElement>(null);
  // The pressed button goes away: say what it did, and go on from the one that is left.
  useEffect(() => {
    if (done) row.current?.querySelector('button')?.focus();
  }, [done, item.stage]);
  if (item.stage === null) return null;

  async function change(action: 'reset' | 'retire') {
    if (
      busy ||
      !window.confirm(
        t(action === 'reset' ? 'itemProgress.confirmReset' : 'itemProgress.confirmRetire'),
      )
    )
      return;
    setFailed(false);
    setDone('');
    setBusy(true);
    try {
      const { facets } = await api.PATCH('/api/v1/items/{key}/progress', {
        params: { path: { key: item.key } },
        body: { action },
      });
      props.onChange({ ...item, facets, stage: action === 'reset' ? 1 : 8 });
      setDone(t(action === 'reset' ? 'itemProgress.resetDone' : 'itemProgress.retireDone'));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Row ref={row}>
      {item.stage !== 1 && (
        <Button
          variant="quiet"
          type="button"
          aria-disabled={busy}
          onClick={() => void change('reset')}
        >
          {t('itemProgress.reset')}
        </Button>
      )}
      {item.stage !== 8 && (
        <Button
          variant="quiet"
          type="button"
          aria-disabled={busy}
          onClick={() => void change('retire')}
        >
          {t('itemProgress.retire')}
        </Button>
      )}
      <VisuallyHidden role="status">{done}</VisuallyHidden>
      {failed && <span role="alert"> {t('itemProgress.failed')}</span>}
    </Row>
  );
}
