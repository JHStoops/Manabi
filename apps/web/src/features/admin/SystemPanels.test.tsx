import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ApiRequestError } from '@manabi/api-client';
import type { ApiClient } from '@manabi/api-client';
import type { AdminActivity, AdminSystem } from '@manabi/core';
import '../../i18n';
import { ApiContext } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import { ActivityPanel } from './ActivityPanel';
import { SystemPanel } from './SystemPanel';

// Component tests for the admin activity and system panels (#80): FR-201, FR-202.

function show(ui: JSX.Element, api: Partial<Record<'GET' | 'POST', jest.Mock>>) {
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <AppThemeProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
}

beforeEach(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

describe('ActivityPanel', () => {
  it('shows each day and the open answer reports', async () => {
    const activity: AdminActivity = {
      days: [
        { date: '2026-12-04', activeLearners: 3, lessonsCompleted: 2, reviewsCompleted: 41 },
        { date: '2026-12-03', activeLearners: 1, lessonsCompleted: 0, reviewsCompleted: 7 },
      ],
      openAnswerReports: 2,
    };
    show(<ActivityPanel />, { GET: jest.fn().mockResolvedValue(activity) });
    const row = (await screen.findByRole('cell', { name: '2026-12-04' })).closest('tr')!;
    expect(
      within(row)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toEqual(['2026-12-04', '3', '2', '41']);
    expect(screen.getByText('2 open answer reports')).toBeTruthy();
  });
});

describe('SystemPanel', () => {
  const system: AdminSystem = {
    version: '1.0.0',
    storage: {
      databaseBytes: 12.5 * 1024 * 1024,
      mediaBytes: 0,
      mediaFiles: 0,
      backupsBytes: 3 * 1024 * 1024,
    },
    lastBackupAt: null,
  };

  it('formats the audio file count with a thousands separator', async () => {
    const big = {
      ...system,
      storage: { ...system.storage, mediaFiles: 1204, mediaBytes: 5 * 1024 * 1024 },
    };
    show(<SystemPanel />, { GET: jest.fn().mockResolvedValue(big), POST: jest.fn() });
    expect(await screen.findByText('1,204 files, 5 MB')).toBeTruthy();
  });

  it('shows version, storage and last backup, and starts a backup', async () => {
    const api = { GET: jest.fn().mockResolvedValue(system), POST: jest.fn() };
    api.POST.mockResolvedValueOnce({ jobId: 'j1' });
    show(<SystemPanel />, api);
    expect(await screen.findByText('1.0.0')).toBeTruthy();
    expect(screen.getByText('12.5 MB')).toBeTruthy();
    expect(screen.getByText('3 MB')).toBeTruthy();
    expect(screen.getByText('None yet')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Back up now' }));
    expect(await screen.findByText(/Backup started/)).toBeTruthy();
    expect(api.POST).toHaveBeenCalledWith('/api/v1/admin/backups', { body: {} });
    expect(screen.getByRole('button', { name: 'Back up now' }).getAttribute('aria-disabled')).toBe(
      'true',
    );

    api.GET.mockResolvedValueOnce({ ...system, lastBackupAt: '2026-12-04T03:00:00.000Z' });
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(
      await screen.findByText(new Date('2026-12-04T03:00:00.000Z').toLocaleString()),
    ).toBeTruthy();
  });

  it('shows the audio file count and size, singular for one file', async () => {
    const api = { GET: jest.fn().mockResolvedValue(system), POST: jest.fn() };
    api.GET.mockResolvedValue({
      ...system,
      storage: { ...system.storage, mediaFiles: 3, mediaBytes: 2 * 1024 * 1024 },
    });
    show(<SystemPanel />, api);
    expect(await screen.findByText('3 files, 2 MB')).toBeTruthy();

    api.GET.mockResolvedValueOnce({
      ...system,
      storage: { ...system.storage, mediaFiles: 1, mediaBytes: 1024 * 1024 },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByText('1 file, 1 MB')).toBeTruthy();
  });

  it('says when the job queue is down', async () => {
    const api = {
      GET: jest.fn().mockResolvedValue(system),
      POST: jest.fn().mockRejectedValue(new ApiRequestError(503, 'service_unavailable', 'down')),
    };
    show(<SystemPanel />, api);
    fireEvent.click(await screen.findByRole('button', { name: 'Back up now' }));
    expect(await screen.findByText(/job queue is unavailable/)).toBeTruthy();
  });
});
