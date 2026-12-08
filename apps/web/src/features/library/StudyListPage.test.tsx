import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiRequestError } from '@manabi/api-client';
import type { ApiClient } from '@manabi/api-client';
import type { Item, StudyListDetail } from '@manabi/core';
import { japanese } from '@manabi/lang-ja';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { ApiContext, SessionProvider } from '../../state/session';
import StudyListPage from './StudyListPage';

// FR-250: a list's items with stages, where unlearned ones are taught, remove and Practise.

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const word = (id: number, written: string, reading: string, meaning: string) =>
  ({
    id,
    key: `ja:word:${written}`,
    type: 'word',
    levelCode: 'N5',
    data: { written, reading, senses: [{ partsOfSpeech: ['noun'], meanings: [meaning] }] },
    overrides: {},
  }) as unknown as Item;

const detail = (learned: [boolean, boolean]): StudyListDetail =>
  ({
    id: 4,
    courseId: 3,
    name: 'Food',
    itemCount: 2,
    learnedCount: learned.filter(Boolean).length,
    items: [
      {
        item: word(1, '水', 'みず', 'water'),
        stage: learned[0] ? 2 : null,
        learned: learned[0],
        taughtIn: null,
      },
      {
        item: word(2, '米', 'こめ', 'rice'),
        stage: learned[1] ? 2 : null,
        learned: learned[1],
        taughtIn: { levelCode: 'N5', unitTitle: 'Eating', lessonTitle: 'Rice' },
      },
    ],
  }) as unknown as StudyListDetail;

function mount(
  result: StudyListDetail | Promise<never>,
  {
    status = 'ready' as 'ready' | 'error' | 'loading',
    remove = jest.fn(() => Promise.resolve({})),
    refetched = undefined as StudyListDetail | undefined,
  } = {},
) {
  const first = () => (result instanceof Promise ? result : Promise.resolve(result));
  const api = {
    GET: jest
      .fn()
      .mockImplementationOnce(first)
      .mockImplementation(() => (refetched ? Promise.resolve(refetched) : first())),
    DELETE: remove,
  };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <SessionProvider>
        <AppThemeProvider>
          <ActivePluginStatusContext.Provider value={status as 'ready'}>
            <ActivePluginContext.Provider value={status === 'ready' ? japanese : null}>
              <MemoryRouter initialEntries={['/library/lists/4']}>
                <Routes>
                  <Route path="/library/lists/:id" element={<StudyListPage />} />
                </Routes>
              </MemoryRouter>
            </ActivePluginContext.Provider>
          </ActivePluginStatusContext.Provider>
        </AppThemeProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return api;
}

const items = () => within(screen.getByRole('list', { name: 'Items in this list' }));

describe('StudyListPage', () => {
  it('shows tiles with stage, the counts, and where an unlearned item is taught', async () => {
    const api = mount(detail([true, false]));
    await screen.findByRole('heading', { name: 'Food' });
    expect(api.GET).toHaveBeenCalledWith('/api/v1/study-lists/{id}', {
      params: { path: { id: '4' } },
    });
    screen.getByText('2 items, 1 learned');
    items().getByText('water');
    items().getByText('rice');
    expect(items().getAllByText('Learning')).toHaveLength(1);
    expect(items().getAllByText('Not started')).toHaveLength(1);
    // Only the unlearned item says it is not learned, and where the path teaches it.
    expect(items().getAllByText('Not yet learned.')).toHaveLength(1);
    items().getByText('Taught in N5, Eating, Rice.');
    expect(screen.getByRole('link', { name: 'My lists' }).getAttribute('href')).toBe(
      '/library/lists',
    );
  });

  it('says when no lesson teaches an unlearned item', async () => {
    const body = detail([false, false]);
    body.items[1]!.taughtIn = null;
    mount(body);
    expect(await screen.findAllByText('No lesson teaches this yet.')).toHaveLength(2);
  });

  it('links Practise to the list session when something is learned', async () => {
    mount(detail([true, false]));
    const practise = await screen.findByRole('link', { name: 'Practise' });
    expect(practise.getAttribute('href')).toBe('/study-list/4');
  });

  it('disables Practise and explains why when nothing is learned', async () => {
    mount(detail([false, false]));
    const practise = await screen.findByRole('button', { name: 'Practise' });
    expect(practise.hasAttribute('disabled')).toBe(true);
    expect(practise.getAttribute('aria-describedby')).toBe('nothing-learned');
    expect(document.getElementById('nothing-learned')!.textContent).toBe(
      'Practice uses only the items you have learned. Learn some of these on your path first.',
    );
    expect(screen.queryByRole('link', { name: 'Practise' })).toBeNull();
  });

  it('removes an item and keeps the rest', async () => {
    // The server's refetched counts win: the rest of the list has nothing practicable.
    const after = { ...detail([false, true]), itemCount: 1, learnedCount: 0 };
    after.items = [after.items[1]!];
    const api = mount(detail([true, true]), { refetched: after });
    await screen.findByRole('heading', { name: 'Food' });
    fireEvent.click(screen.getByRole('button', { name: 'Remove 水' }));
    await screen.findByText('1 item, 0 learned');
    expect(api.GET.mock.calls.filter(([path]) => path === '/api/v1/study-lists/{id}')).toHaveLength(
      2,
    );
    screen.getByRole('button', { name: 'Practise' });
    expect(api.DELETE).toHaveBeenCalledWith('/api/v1/study-lists/{id}/items/{itemKey}', {
      params: { path: { id: '4', itemKey: 'ja:word:水' } },
    });
    expect(items().queryByText('water')).toBeNull();
    items().getByText('rice');
  });

  it('shows the problem and keeps the item when removing fails', async () => {
    mount(detail([true, true]), {
      remove: jest.fn(() => Promise.reject(new ApiRequestError(500, 'internal_error', 'boom'))),
    });
    await screen.findByRole('heading', { name: 'Food' });
    fireEvent.click(screen.getByRole('button', { name: 'Remove 水' }));
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
    items().getByText('water');
  });

  it('says when the list is empty', async () => {
    mount({ ...detail([false, false]), items: [] });
    await screen.findByText(/This list is empty/);
  });

  it('shows the API problem, and a course that failed to load', async () => {
    mount(Promise.reject(new ApiRequestError(404, 'not_found', 'List not found')));
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
    cleanup();
    mount(detail([true, true]), { status: 'error' });
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Your course could not be loaded. Check your connection and reload the page.',
    );
  });

  it('waits while the course plugin is loading', async () => {
    mount(detail([true, true]), { status: 'loading' });
    await screen.findByText('Loading…');
    expect(screen.queryByRole('heading', { name: 'Food' })).toBeNull();
  });
});
