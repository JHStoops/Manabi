import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminActivity } from '@manabi/core';
import { useApi } from '../../state/session';
import { apiErrorMessage } from '../auth/ui';
import { Section, scrollable } from './ui';
import { Table } from '../../ui';

/** FR-201: active learners, lessons and reviews per day, and open answer reports. */
export function ActivityPanel() {
  const { t } = useTranslation();
  const api = useApi();
  const [activity, setActivity] = useState<AdminActivity | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    api
      .GET('/api/v1/admin/activity')
      .then(setActivity, (err: unknown) => setMessage(apiErrorMessage(t, err)));
  }, [api, t]);

  return (
    <Section aria-labelledby="admin-activity" {...scrollable}>
      <h2 id="admin-activity">{t('admin.activity.title')}</h2>
      {message && <p role="status">{message}</p>}
      {activity && (
        <>
          <p>{t('admin.activity.openReports', { count: activity.openAnswerReports })}</p>
          <Table>
            <thead>
              <tr>
                <th>{t('admin.activity.date')}</th>
                <th>{t('admin.activity.activeLearners')}</th>
                <th>{t('admin.activity.lessons')}</th>
                <th>{t('admin.activity.reviews')}</th>
              </tr>
            </thead>
            <tbody>
              {activity.days.map((day) => (
                <tr key={day.date}>
                  <td>{day.date}</td>
                  <td>{day.activeLearners}</td>
                  <td>{day.lessonsCompleted}</td>
                  <td>{day.reviewsCompleted}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      )}
    </Section>
  );
}
