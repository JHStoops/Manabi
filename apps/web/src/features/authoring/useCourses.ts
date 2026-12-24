import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CourseListEntry } from '@manabi/core';
import { useApi } from '../../state/session';
import { apiErrorMessage } from '../auth/ui';

/** Every course an admin can edit, drafts included; null until they are loaded. */
export function useCourses() {
  const { t } = useTranslation();
  const api = useApi();
  const [courses, setCourses] = useState<CourseListEntry[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.GET('/api/v1/courses').then(
      (body) => setCourses(body.courses),
      (err: unknown) => setError(apiErrorMessage(t, err)),
    );
  }, [api, t]);
  return { courses, error };
}
