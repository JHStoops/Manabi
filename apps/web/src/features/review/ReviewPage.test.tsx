import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { ReviewSummary, User } from '@manabi/core';
import '../../i18n';
import { ApiContext, SessionProvider, useSessionDispatch } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import ReviewPage from './ReviewPage';

// FR-113, NFR-31: the Review tab renders the summary and forecast from the API.

beforeEach(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

const summary = (dueNow: number, reviewsLeftToday = 100): ReviewSummary => ({
  dueNow,
  forecast: Array.from({ length: 7 }, (_, i) => ({ date: `2026-11-${26 + (i % 5)}`, count: i })),
  reviewsLeftToday,
  newItemCapReached: false,
  reviewFirst: false,
});

function show(body: ReviewSummary | Error) {
  const api = {
    GET: jest.fn(() => (body instanceof Error ? Promise.reject(body) : Promise.resolve(body))),
  };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <AppThemeProvider>
        <MemoryRouter>
          <ReviewPage />
        </MemoryRouter>
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
}

describe('ReviewPage', () => {
  it('shows the due count, a start link and a count for each forecast day', async () => {
    show(summary(12));
    expect(await screen.findByRole('heading', { name: '12 reviews due now' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Start review' }).getAttribute('href')).toBe(
      '/review/session',
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(7);
    expect(screen.getByLabelText(/: 6 due$/)).toBeTruthy();
  });

  it('offers no start when nothing is due', async () => {
    show(summary(0));
    expect(await screen.findByRole('heading', { name: 'You are all caught up' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Start review' })).toBeNull();
  });

  // FR-115
  it('offers no start once the daily review cap is reached', async () => {
    show(summary(12, 0));
    expect(await screen.findByText(/today's review limit/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Start review' })).toBeNull();
  });

  it('says so when the summary cannot be loaded', async () => {
    show(new Error('down'));
    expect((await screen.findByRole('alert')).textContent).toContain('could not be loaded');
  });
});

// #639, FR-113: the summary is the active course's, and follows a course switch without a reload.
describe('ReviewPage course scope', () => {
  const userOf = (activeCourseId: number | null) =>
    ({ id: 1, settings: learnerSettingsSchema.parse({ activeCourseId }) }) as User;

  function Switch() {
    const dispatch = useSessionDispatch();
    return (
      <button onClick={() => dispatch({ type: 'signedIn', user: userOf(2) })}>switch course</button>
    );
  }

  function showScoped(active: number | null) {
    const api = {
      GET: jest.fn(
        (path: string, init?: { params: { query: { courseId?: string } } }) =>
          Promise.resolve(
            path === '/api/v1/me'
              ? userOf(active)
              : summary(init!.params.query.courseId === '2' ? 5 : 12),
          ) as Promise<unknown>,
      ),
    };
    render(
      <ApiContext.Provider value={api as unknown as ApiClient}>
        <SessionProvider>
          <AppThemeProvider>
            <MemoryRouter>
              <Switch />
              <ReviewPage />
            </MemoryRouter>
          </AppThemeProvider>
        </SessionProvider>
      </ApiContext.Provider>,
    );
    return api;
  }

  it('sends the active course and refetches when it changes', async () => {
    const api = showScoped(1);
    expect(await screen.findByRole('heading', { name: '12 reviews due now' })).toBeTruthy();
    expect(api.GET).toHaveBeenCalledWith('/api/v1/reviews/summary', {
      params: { query: { courseId: '1' } },
    });
    fireEvent.click(screen.getByRole('button', { name: 'switch course' }));
    expect(await screen.findByRole('heading', { name: '5 reviews due now' })).toBeTruthy();
    expect(api.GET).toHaveBeenLastCalledWith('/api/v1/reviews/summary', {
      params: { query: { courseId: '2' } },
    });
  });

  it('leaves the course out when none is active', async () => {
    const api = showScoped(null);
    await screen.findByRole('heading', { name: '12 reviews due now' });
    expect(api.GET).toHaveBeenCalledWith('/api/v1/reviews/summary', {
      params: { query: { courseId: undefined } },
    });
  });
});
