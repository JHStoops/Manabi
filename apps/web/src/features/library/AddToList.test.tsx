import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ApiRequestError } from '@manabi/api-client';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { StudyListSummary, User } from '@manabi/core';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ApiContext, SessionProvider } from '../../state/session';
import { AddToList } from './AddToList';

// FR-250: "Add to list": a keyboard-operable menu of the active course's lists plus "New list…".

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const list = (id: number, name: string) =>
  ({ id, name, itemCount: 0, learnedCount: 0 }) as unknown as StudyListSummary;
const me = (activeCourseId: number | null) =>
  ({ id: 1, role: 'learner', settings: learnerSettingsSchema.parse({ activeCourseId }) }) as User;
const conflict = (message: string) => new ApiRequestError(409, 'conflict', message);

function mount({
  lists = [list(1, 'Food'), list(2, 'Travel')],
  activeCourseId = 3 as number | null,
  put = jest.fn(() => Promise.resolve({})),
  post = jest.fn(() => Promise.resolve(list(9, 'Fresh'))),
  getLists = () => Promise.resolve({ lists }),
} = {}) {
  const api = {
    GET: jest.fn((url: string) =>
      url === '/api/v1/me' ? Promise.resolve(me(activeCourseId)) : getLists(),
    ),
    PUT: put,
    POST: post,
  };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <SessionProvider>
        <AppThemeProvider>
          <AddToList itemKey="ja:word:水:みず" label="水" />
        </AppThemeProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return api;
}

const trigger = () => screen.findByRole('button', { name: 'Add to list: 水' });

describe('AddToList', () => {
  it('renders nothing without an active course', async () => {
    const api = mount({ activeCourseId: null });
    await waitFor(() => expect(api.GET).toHaveBeenCalled());
    expect(screen.queryByRole('button')).toBeNull();
  });

  it("lists the course's lists and adds the item to the chosen one", async () => {
    const api = mount();
    fireEvent.click(await trigger());
    await screen.findByRole('menuitem', { name: 'Food' });
    expect(api.GET).toHaveBeenCalledWith('/api/v1/study-lists', {
      params: { query: { courseId: 3 } },
    });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Travel' }));
    await screen.findByText('Added to Travel.');
    expect(api.PUT).toHaveBeenCalledWith('/api/v1/study-lists/{id}/items/{itemKey}', {
      params: { path: { id: '2', itemKey: 'ja:word:水:みず' } },
      body: {},
    });
    expect(screen.queryByRole('menu')).toBeNull();
    // Focus returns to the button.
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add to list: 水' }));
  });

  it('shows "Added to" in a status snackbar for 8 s, closable, restarted by adding again', async () => {
    const api = mount();
    // The live region is in the page before anything is added, so the note is announced.
    await trigger();
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');
    jest.useFakeTimers();
    try {
      fireEvent.click(await trigger());
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Travel' }));
      await screen.findByText('Added to Travel.');
      expect(status.textContent).toContain('Added to Travel.');
      act(() => void jest.advanceTimersByTime(7000));
      fireEvent.click(await trigger());
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Travel' }));
      await act(async () => {}); // the second add lands, restarting the timer
      expect(api.PUT).toHaveBeenCalledTimes(2);
      act(() => void jest.advanceTimersByTime(7000)); // 14 s in, 7 s after the restart
      screen.getByText('Added to Travel.');
      act(() => void jest.advanceTimersByTime(1000));
      expect(status.textContent).toBe('');
      fireEvent.click(await trigger());
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Food' }));
      await screen.findByText('Added to Food.');
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(status.textContent).toBe('');
    } finally {
      jest.useRealTimers();
    }
  });

  it('shows the API message when adding fails (list limit, duplicate)', async () => {
    mount({ put: jest.fn(() => Promise.reject(conflict('This list is full.'))) });
    fireEvent.click(await trigger());
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Food' }));
    expect((await screen.findByRole('alert')).textContent).toBe('This list is full.');
    // The menu stays open to pick another list.
    screen.getByRole('menu');
  });

  it('creates a new list, then adds the item to it', async () => {
    const api = mount();
    fireEvent.click(await trigger());
    fireEvent.click(await screen.findByRole('menuitem', { name: 'New list…' }));
    const submit = screen.getByRole('button', { name: 'Create and add' });
    expect(submit.getAttribute('aria-disabled')).toBe('true');
    fireEvent.change(screen.getByLabelText('List name'), { target: { value: '  Fresh ' } });
    fireEvent.click(submit);
    await screen.findByText('Added to Fresh.');
    expect(api.POST).toHaveBeenCalledWith('/api/v1/study-lists', {
      body: { courseId: 3, name: 'Fresh' },
    });
    expect(api.PUT).toHaveBeenCalledWith('/api/v1/study-lists/{id}/items/{itemKey}', {
      params: { path: { id: '9', itemKey: 'ja:word:水:みず' } },
      body: {},
    });
  });

  it('shows the API message in the naming form when creating fails (duplicate name)', async () => {
    const api = mount({ post: jest.fn(() => Promise.reject(conflict('Name already used.'))) });
    fireEvent.click(await trigger());
    fireEvent.click(await screen.findByRole('menuitem', { name: 'New list…' }));
    fireEvent.change(screen.getByLabelText('List name'), { target: { value: 'Food' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create and add' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Name already used.');
    expect(api.PUT).not.toHaveBeenCalled();
    // One alert only: the form's, not a second one beside the menu.
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('closes and shows the problem when the lists cannot be loaded', async () => {
    mount({ getLists: () => Promise.reject(new Error('offline')) });
    fireEvent.click(await trigger());
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('works from the keyboard: focus the first item, arrows wrap, Home and End jump, Escape closes', async () => {
    mount();
    const button = await trigger();
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const food = await screen.findByRole('menuitem', { name: 'Food' });
    const travel = screen.getByRole('menuitem', { name: 'Travel' });
    const create = screen.getByRole('menuitem', { name: 'New list…' });
    await waitFor(() => expect(document.activeElement).toBe(food));
    const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
    press('ArrowDown');
    expect(document.activeElement).toBe(travel);
    press('End');
    expect(document.activeElement).toBe(create);
    press('ArrowDown');
    expect(document.activeElement).toBe(food);
    press('ArrowUp');
    expect(document.activeElement).toBe(create);
    press('Home');
    expect(document.activeElement).toBe(food);
    press('Escape');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(button);
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('keeps Escape from reaching a card behind it, and closes on a click outside', async () => {
    mount();
    const outer = jest.fn();
    document.addEventListener('keydown', outer);
    fireEvent.click(await trigger());
    await screen.findByRole('menu');
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    document.removeEventListener('keydown', outer);
    expect(outer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Add to list: 水' }));
    await screen.findByRole('menu');
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
