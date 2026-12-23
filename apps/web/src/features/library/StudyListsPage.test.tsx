import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ApiRequestError } from '@manabi/api-client';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { StudyListSummary, User } from '@manabi/core';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ApiContext, SessionProvider } from '../../state/session';
import StudyListsPage from './StudyListsPage';

// FR-250: the learner's lists: counts, create, rename and delete (with confirmation).

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

const list = (id: number, name: string, itemCount = 0, learnedCount = 0) =>
  ({ id, name, itemCount, learnedCount }) as unknown as StudyListSummary;
const me = (activeCourseId: number | null) =>
  ({ id: 1, role: 'learner', settings: learnerSettingsSchema.parse({ activeCourseId }) }) as User;

function mount({
  lists = [list(2, 'Travel', 1, 0), list(1, 'Food', 3, 2)],
  activeCourseId = 3 as number | null,
  ...methods
}: { lists?: StudyListSummary[]; activeCourseId?: number | null } & Partial<
  Record<'POST' | 'PATCH' | 'DELETE', jest.Mock>
> = {}) {
  const api = {
    GET: jest.fn((url: string) =>
      Promise.resolve(url === '/api/v1/me' ? me(activeCourseId) : { lists }),
    ),
    POST: jest.fn(),
    PATCH: jest.fn(),
    DELETE: jest.fn(() => Promise.resolve({})),
    ...methods,
  };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <SessionProvider>
        <AppThemeProvider>
          <MemoryRouter>
            <StudyListsPage />
          </MemoryRouter>
        </AppThemeProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return api;
}

const rows = () => within(screen.getByRole('list', { name: 'My lists' })).getAllByRole('listitem');

describe('StudyListsPage', () => {
  it('shows each list with its counts, linking to it, and the Library back link', async () => {
    mount();
    await screen.findByRole('heading', { name: 'My lists' });
    expect(await screen.findByRole('link', { name: /Food/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Food/ }).getAttribute('href')).toBe(
      '/library/lists/1',
    );
    screen.getByText('3 items, 2 learned');
    screen.getByText('1 item, 0 learned');
    expect(screen.getByRole('link', { name: 'Library' }).getAttribute('href')).toBe('/library');
  });

  it('asks for a course when none is active, and says when there are no lists', async () => {
    mount({ activeCourseId: null });
    await screen.findByText('Choose a course on the Learn tab to see your lists.');
    cleanup();
    mount({ lists: [] });
    await screen.findByText('You have no lists yet.');
  });

  it('shows the problem when the lists cannot be loaded', async () => {
    mount();
    cleanup();
    const api = {
      GET: jest.fn((url: string) =>
        url === '/api/v1/me'
          ? Promise.resolve(me(3))
          : Promise.reject(new ApiRequestError(500, 'internal_error', 'boom')),
      ),
    };
    render(
      <ApiContext.Provider value={api as unknown as ApiClient}>
        <SessionProvider>
          <AppThemeProvider>
            <MemoryRouter>
              <StudyListsPage />
            </MemoryRouter>
          </AppThemeProvider>
        </SessionProvider>
      </ApiContext.Provider>,
    );
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
  });

  it('creates a list with a trimmed name and keeps the lists sorted by name', async () => {
    const api = mount({ POST: jest.fn(() => Promise.resolve(list(5, 'Greetings'))) });
    await screen.findByRole('link', { name: /Food/ });
    const create = screen.getByRole('button', { name: 'Create list' });
    expect(create.getAttribute('aria-disabled')).toBe('true');
    fireEvent.change(screen.getByLabelText('List name'), { target: { value: ' Greetings ' } });
    fireEvent.click(create);
    await screen.findByRole('link', { name: /Greetings/ });
    expect(api.POST).toHaveBeenCalledWith('/api/v1/study-lists', {
      body: { courseId: 3, name: 'Greetings' },
    });
    expect(rows().map((r) => within(r).getByRole('link').textContent)).toEqual([
      expect.stringContaining('Food'),
      expect.stringContaining('Greetings'),
      expect.stringContaining('Travel'),
    ]);
    expect((screen.getByLabelText('List name') as HTMLInputElement).value).toBe('');
  });

  it('shows the API message when creating fails and keeps the typed name', async () => {
    mount({
      POST: jest.fn(() => Promise.reject(new ApiRequestError(409, 'conflict', 'Name taken.'))),
    });
    await screen.findByRole('link', { name: /Food/ });
    fireEvent.change(screen.getByLabelText('List name'), { target: { value: 'Food' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create list' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Name taken.');
    expect((screen.getByLabelText('List name') as HTMLInputElement).value).toBe('Food');
  });

  it('renames a list, and cancel leaves it as it was', async () => {
    const api = mount({ PATCH: jest.fn(() => Promise.resolve(list(1, 'Zebra', 3, 2))) });
    await screen.findByRole('link', { name: /Food/ });
    fireEvent.click(screen.getByRole('button', { name: 'Rename Food' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    screen.getByRole('link', { name: /Food/ });
    expect(api.PATCH).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Rename Food' }));
    const field = screen.getAllByLabelText('List name').at(-1) as HTMLInputElement;
    expect(field.value).toBe('Food');
    fireEvent.change(field, { target: { value: ' Zebra ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('link', { name: /Zebra/ });
    expect(api.PATCH).toHaveBeenCalledWith('/api/v1/study-lists/{id}', {
      params: { path: { id: '1' } },
      body: { name: 'Zebra' },
    });
    expect(screen.queryByRole('link', { name: /Food/ })).toBeNull();
    // Re-sorted: Travel before Zebra.
    expect(rows().map((r) => within(r).getByRole('link').textContent)).toEqual([
      expect.stringContaining('Travel'),
      expect.stringContaining('Zebra'),
    ]);
  });

  it('shows the API message when renaming fails and stays in the form', async () => {
    mount({
      PATCH: jest.fn(() => Promise.reject(new ApiRequestError(409, 'conflict', 'Name taken.'))),
    });
    await screen.findByRole('link', { name: /Food/ });
    fireEvent.click(screen.getByRole('button', { name: 'Rename Food' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Name taken.');
    screen.getByRole('button', { name: 'Save' });
  });

  it('deletes a list only after confirmation', async () => {
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
    const api = mount();
    await screen.findByRole('link', { name: /Food/ });
    fireEvent.click(screen.getByRole('button', { name: 'Delete Food' }));
    expect(confirm).toHaveBeenCalledWith('Delete the list "Food"? Its items stay in the Library.');
    expect(api.DELETE).not.toHaveBeenCalled();
    screen.getByRole('link', { name: /Food/ });

    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Food' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: /Food/ })).toBeNull());
    expect(api.DELETE).toHaveBeenCalledWith('/api/v1/study-lists/{id}', {
      params: { path: { id: '1' } },
    });
    screen.getByRole('link', { name: /Travel/ });
  });

  it('keeps the list and shows the problem when deleting fails', async () => {
    jest.spyOn(window, 'confirm').mockReturnValue(true);
    mount({ DELETE: jest.fn(() => Promise.reject(new Error('offline'))) });
    await screen.findByRole('link', { name: /Food/ });
    fireEvent.click(screen.getByRole('button', { name: 'Delete Food' }));
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
    screen.getByRole('link', { name: /Food/ });
  });
});
