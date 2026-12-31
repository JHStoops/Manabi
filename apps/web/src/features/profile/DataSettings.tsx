import { useState } from 'react';
import type { FormEvent } from 'react';
import styled from '@emotion/styled';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useApi, useSessionDispatch } from '../../state/session';
import { apiErrorMessage } from '../auth/ui';
import { Button, Field } from '../../ui';

const Export = styled(Button.withComponent('a'))`
  width: 100%;
  margin-bottom: ${({ theme }) => theme.spacing(4)};
`;

/** Deleting is outlined in the warning color, and never the filled button of the panel. */
const Danger = styled(Button)`
  width: 100%;
  &:not([aria-disabled='true']) {
    border-color: ${({ theme }) => theme.colors.wrong};
    color: ${({ theme }) => theme.colors.wrong};
  }
`;

// FR-008, Product Spec section 11 (Data): export my progress (DR-10, docs/export-format.md) and
// delete my account (DR-07), confirmed with the password.
export default function DataSettings() {
  const { t } = useTranslation();
  const api = useApi();
  const dispatch = useSessionDispatch();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function deleteAccount(event: FormEvent) {
    event.preventDefault();
    if (busy || password === '') return;
    setBusy(true);
    setProblem(null);
    try {
      await api.DELETE('/api/v1/me', { body: { password } });
      dispatch({ type: 'signedOut' });
    } catch (err) {
      setProblem(apiErrorMessage(t, err));
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="data-settings">
      <h2 id="data-settings">{t('profile.groups.data')}</h2>
      {/* The server sends it as an attachment, so the browser saves it instead of navigating.
          shortcut: a failed export (session expired) is saved as the file too; fetch it and show
          the error if learners hit that. */}
      <Export variant="secondary" href="/api/v1/me/export" download="manabi-export.json">
        <Download size={20} aria-hidden="true" />
        {t('profile.exportData')}
      </Export>
      <form onSubmit={deleteAccount}>
        <p>{t('profile.deleteWarning')}</p>
        <Field
          label={t('profile.deletePassword')}
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {problem && <p role="alert">{problem}</p>}
        <Danger type="submit" variant="secondary" aria-disabled={busy || password === ''}>
          {t('profile.deleteAccount')}
        </Danger>
      </form>
    </section>
  );
}
