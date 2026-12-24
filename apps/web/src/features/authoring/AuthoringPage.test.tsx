import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import '../../i18n';
import { ApiContext } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import AuthoringPage from './AuthoringPage';
import ToolPage from './ToolPage';
import { TOOLS } from './tools';

// The authoring home and the pages of its tools (#520).

const courses = [
  { id: 1, title: 'Japanese' },
  { id: 2, title: 'Spanish' },
];
const Address = () => {
  const { pathname, search } = useLocation();
  return <output>{pathname + search}</output>;
};

function show(address: string, list: Promise<unknown> = Promise.resolve({ courses })) {
  const api = {
    GET: jest.fn((path: string, _options?: unknown) =>
      path === '/api/v1/courses' ? list : Promise.resolve({ items: [], nextCursor: null }),
    ),
  };
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <AppThemeProvider>
        <MemoryRouter initialEntries={[address]}>
          <Address />
          <Routes>
            <Route path="/authoring" element={<AuthoringPage />} />
            {TOOLS.map((tool) => (
              <Route key={tool} path={`/authoring/${tool}`} element={<ToolPage tool={tool} />} />
            ))}
          </Routes>
        </MemoryRouter>
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
  return api;
}

it('links to every course and tool, and loads nothing else', async () => {
  const api = show('/authoring');
  await screen.findByRole('link', { name: 'Japanese' });
  expect(screen.getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
    ['Japanese', '/authoring/courses/1'],
    ['Spanish', '/authoring/courses/2'],
    ['Items', '/authoring/items'],
    ['Sentences', '/authoring/sentences'],
    ['Answer reports', '/authoring/reports'],
    ['Pins to review', '/authoring/pins'],
  ]);
  expect(api.GET.mock.calls.map(([path]) => path)).toEqual(['/api/v1/courses']);
});

it.each([
  ['items', 'Items'],
  ['sentences', 'Sentences'],
  ['reports', 'Answer reports'],
  ['pins', 'Pins to review'],
])('gives %s a page of its own, with one main heading', async (tool, name) => {
  show(`/authoring/${tool}`);
  expect(await screen.findByRole('heading', { level: 1, name })).toBeTruthy();
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('link', { name: 'Authoring' }).getAttribute('href')).toBe('/authoring');
});

it('keeps the chosen course of a tool in the address', async () => {
  show('/authoring/items?course=2');
  const select = (await screen.findByLabelText('Course')) as HTMLSelectElement;
  expect(select.value).toBe('2');
  fireEvent.change(select, { target: { value: '1' } });
  await waitFor(() =>
    expect(screen.getByText('/authoring/items?course=1', { selector: 'output' })).toBeTruthy(),
  );
  expect((screen.getByLabelText('Course') as HTMLSelectElement).value).toBe('1');
});

it('says when there is no course, or when they cannot be loaded', async () => {
  show('/authoring/items', Promise.resolve({ courses: [] }));
  expect(await screen.findByText('Nothing here yet.')).toBeTruthy();
  show('/authoring', Promise.reject(new Error('down')));
  show('/authoring/items', Promise.reject(new Error('down')));
  await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));
});
