import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminSystem } from '@manabi/core';
import { ApiRequestError } from '@manabi/api-client';
import { useApi } from '../../state/session';
import { apiErrorMessage } from '../auth/ui';
import { Section } from './ui';
import { Button, StatusLine } from '../../ui';

const MB = 1024 * 1024;

/** FR-202: app version, storage used, last backup time and "back up now". */
export function SystemPanel() {
  const { t, i18n } = useTranslation();
  const api = useApi();
  const [system, setSystem] = useState<AdminSystem | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  // One backup per visit: repeated clicks would only queue more full dumps.
  const [started, setStarted] = useState(false);

  const fail = useCallback(
    (err: unknown) =>
      setError(
        err instanceof ApiRequestError && err.code === 'service_unavailable'
          ? t('admin.imports.queueDown')
          : apiErrorMessage(t, err),
      ),
    [t],
  );
  const load = useCallback(
    () => api.GET('/api/v1/admin/system').then(setSystem, fail),
    [api, fail],
  );
  useEffect(() => void load(), [load]);

  async function backUp() {
    if (started) return;
    setMessage('');
    setError('');
    try {
      await api.POST('/api/v1/admin/backups', { body: {} });
      setStarted(true);
      setMessage(t('admin.system.backupStarted'));
    } catch (err) {
      fail(err);
    }
  }

  const size = (bytes: number) =>
    t('admin.system.megabytes', {
      size: (bytes / MB).toLocaleString(i18n.language, { maximumSignificantDigits: 3 }),
    });

  return (
    <Section aria-labelledby="admin-system">
      <h2 id="admin-system">{t('admin.system.title')}</h2>
      {system && (
        <dl>
          <dt>{t('admin.system.version')}</dt>
          <dd>{system.version}</dd>
          <dt>{t('admin.system.database')}</dt>
          <dd>{size(system.storage.databaseBytes)}</dd>
          <dt>{t('admin.system.mediaLabel')}</dt>
          <dd>
            {t('admin.system.media', {
              count: system.storage.mediaFiles,
              size: size(system.storage.mediaBytes),
            })}
          </dd>
          <dt>{t('admin.system.backups')}</dt>
          <dd>{size(system.storage.backupsBytes)}</dd>
          <dt>{t('admin.system.lastBackup')}</dt>
          <dd>
            {system.lastBackupAt
              ? new Date(system.lastBackupAt).toLocaleString()
              : t('admin.system.noBackup')}
          </dd>
        </dl>
      )}
      <Button
        variant="secondary"
        type="button"
        aria-disabled={started}
        onClick={() => void backUp()}
      >
        {t('admin.system.backUpNow')}
      </Button>{' '}
      <Button variant="secondary" type="button" onClick={() => void load()}>
        {t('admin.imports.refresh')}
      </Button>
      <StatusLine>{message}</StatusLine>
      {error && <p role="alert">{error}</p>}
    </Section>
  );
}
