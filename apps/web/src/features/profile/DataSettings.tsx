import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useApi, useSessionDispatch } from '../../state/session';
import { apiErrorMessage } from '../auth/ui';
import { Button, Field } from '../../ui';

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
      <p>
        <a href="/api/v1/me/export" download="manabi-export.json">
          {t('profile.exportData')}
        </a>
      </p>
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
        <Button type="submit" disabled={busy || password === ''}>
          {t('profile.deleteAccount')}
        </Button>
      </form>
    </section>
  );
}
