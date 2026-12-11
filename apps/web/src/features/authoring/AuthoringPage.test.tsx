import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import '../../i18n';
import { ApiContext } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import AuthoringPage from './AuthoringPage';

// Regression for #378: a late response for the old course must not replace the new course's tree.

const treeOf = (id: number, title: string) => ({
  course: {
    id,
    key: `c${id}`,
    targetLang: 'ja',
    baseLang: 'en',
    plugin: 'ja',
    title,
    status: 'published',
  },
  sections: [],
});

it('shows only the selected course tree when the first response lands last', async () => {
  let resolveA: (v: unknown) => void = () => {};
  const GET = jest.fn((path: string, opts?: { params?: { path: { id: string } } }) => {
    if (path === '/api/v1/courses') {
      return Promise.resolve({
        courses: [
          { id: 1, title: 'Course A' },
          { id: 2, title: 'Course B' },
        ],
      });
    }
    if (path === '/api/v1/authoring/courses/{id}') {
      return opts?.params?.path.id === '1'
        ? new Promise((r) => (resolveA = r))
        : Promise.resolve(treeOf(2, 'Tree B'));
    }
    return new Promise(() => {}); // other panels stay loading
  });
  const api = { GET, POST: jest.fn(), PATCH: jest.fn(), PUT: jest.fn(), DELETE: jest.fn() };
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <AppThemeProvider>
        <MemoryRouter>
          <AuthoringPage />
        </MemoryRouter>
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
  const select = await screen.findByLabelText('Course');
  await waitFor(() => expect((select as HTMLSelectElement).value).toBe('1'));
  fireEvent.change(select, { target: { value: '2' } });
  await screen.findByText('Tree B');
  await act(async () => resolveA(treeOf(1, 'Tree A')));
  expect(screen.queryByText('Tree A')).toBeNull();
  expect(screen.getByText('Tree B')).toBeTruthy();
});
