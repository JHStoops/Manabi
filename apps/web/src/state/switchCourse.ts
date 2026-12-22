import { useApi, useSession, useSessionDispatch } from './session';

/**
 * FR-023: makes a course the learner's active one, enrolling them if they are not yet. Rejects
 * when the server refuses.
 */
export function useSwitchCourse(): (courseId: number) => Promise<void> {
  const api = useApi();
  const { user } = useSession();
  const dispatch = useSessionDispatch();
  return async (courseId) => {
    await api.POST('/api/v1/courses/{id}/enroll', {
      params: { path: { id: String(courseId) } },
      body: {},
    });
    // The server set settings.activeCourseId; the session copy drives the course's features.
    if (user) {
      dispatch({
        type: 'signedIn',
        user: { ...user, settings: { ...user.settings, activeCourseId: courseId } },
      });
    }
  };
}
