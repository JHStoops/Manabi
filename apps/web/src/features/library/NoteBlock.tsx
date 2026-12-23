import { useState } from 'react';
import type { FormEvent } from 'react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import { MAX_NOTE_LENGTH } from '@manabi/core';
import { useApi } from '../../state/session';
import { apiErrorMessage } from '../auth/ui';
import { Button, Textarea } from '../../ui';

// FR-076: the "My note" block of the item detail pages (Product Spec section 5); private to the
// learner (NFR-14). A blank note clears it.
const NoteText = styled(Textarea)`
  display: block;
  width: 100%;
  margin-bottom: ${({ theme }) => theme.spacing(2)};
`;

export function NoteBlock({ itemKey, note }: { itemKey: string; note: string | null }) {
  const { t } = useTranslation();
  const api = useApi();
  const [body, setBody] = useState(note ?? '');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setStatus('');
    try {
      const saved = await api.PUT('/api/v1/items/{key}/note', {
        params: { path: { key: itemKey } },
        body: { body },
      });
      setBody(saved.note ?? '');
      setStatus(saved.note === null ? t('library.noteCleared') : t('library.noteSaved'));
    } catch (err) {
      setStatus(apiErrorMessage(t, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="my-note">
      <h2 id="my-note">{t('library.myNote')}</h2>
      <form onSubmit={save}>
        <NoteText
          aria-labelledby="my-note"
          rows={3}
          maxLength={MAX_NOTE_LENGTH}
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            setStatus('');
          }}
        />
        <Button type="submit" aria-disabled={busy}>
          {t('library.saveNote')}
        </Button>
        <p role="status">{status}</p>
      </form>
    </section>
  );
}
