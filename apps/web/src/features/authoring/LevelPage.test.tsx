import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiRequestError } from '@manabi/api-client';
import type { ApiClient } from '@manabi/api-client';
import type { CourseLevel, SectionLevel, UnitLevel } from '@manabi/core';
import '../../i18n';
import { ApiContext } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import LevelPage from './LevelPage';

// Component tests for the pages of a course, a section and a unit (#41, #520): FR-220, FR-225.

const lesson = (id: number, title: string, position: number): UnitLevel['lessons'][number] => ({
  id,
  unitId: 10,
  key: `ja-en:n5:greetings:${title}`,
  position,
  type: 'vocabulary',
  title,
  status: 'draft',
});
const parents = { course: { id: 7, title: 'Japanese' }, section: { id: 5, title: 'N5' } };

const unit = (
  lessons = [lesson(1, 'a', 0), lesson(2, 'b', 1), lesson(3, 'c', 2)],
  title = 'Greetings',
): UnitLevel => ({ ...parents, unit: { id: 10, title }, lessons });

const section = (status: 'draft' | 'published' = 'draft'): SectionLevel => ({
  ...parents,
  units: [
    {
      id: 10,
      sectionId: 5,
      key: 'ja-en:n5:greetings',
      position: 0,
      title: 'Greetings',
      status,
      lessonCount: 1,
    },
  ],
});

const course = (titles = ['N5']): CourseLevel => ({
  course: {
    id: 7,
    key: 'ja-en',
    targetLang: 'ja',
    baseLang: 'en',
    plugin: 'ja',
    title: 'Japanese',
    status: 'published',
  },
  sections: titles.map((title, i) => ({
    id: 5 + i,
    courseId: 7,
    key: `ja-en:${title}`,
    position: i,
    title,
    levelCode: 'N5',
    unitCount: 2,
  })),
});

/** Shows the page at an address; `answer` is what its read gives. */
async function show(address: string, answer: unknown) {
  const api = {
    GET: jest.fn((_path: string, _options: unknown): Promise<unknown> => Promise.resolve(answer)),
    POST: jest.fn(),
    PATCH: jest.fn(),
    DELETE: jest.fn(),
  };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <AppThemeProvider>
        <MemoryRouter initialEntries={[address]}>
          <Link to="/authoring/units/11">Other unit</Link>
          <Routes>
            <Route path="/authoring/courses/:id" element={<LevelPage of="course" />} />
            <Route path="/authoring/sections/:id" element={<LevelPage of="section" />} />
            <Route path="/authoring/units/:id" element={<LevelPage of="unit" />} />
          </Routes>
        </MemoryRouter>
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
  await screen.findByRole('navigation', { name: 'Breadcrumbs' });
  return api;
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name });
const row = (name: string) => screen.getByRole('listitem', { name });
const rows = (list: string) =>
  within(screen.getByRole('list', { name: list }))
    .queryAllByRole('listitem')
    .map((li) => li.getAttribute('aria-label'));
const crumbs = () =>
  within(screen.getByRole('navigation', { name: 'Breadcrumbs' }))
    .getAllByRole('link')
    .map((a) => [a.textContent, a.getAttribute('href')]);
const fill = (form: HTMLElement, fields: Record<string, string>) => {
  for (const [label, value] of Object.entries(fields)) {
    fireEvent.change(within(form).getByLabelText(label), { target: { value } });
  }
};

beforeEach(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

it('shows each level with its parents, its rows and the way into them (#520)', async () => {
  let api = await show('/authoring/courses/7', course());
  await heading('Japanese');
  expect(api.GET.mock.calls).toEqual([
    ['/api/v1/authoring/courses/{id}', { params: { path: { id: '7' } } }],
  ]);
  expect(crumbs()).toEqual([['Authoring', '/authoring']]);
  expect(rows('Sections')).toEqual(['N5']);
  expect(within(row('N5')).getByText('N5 · 2 units')).toBeTruthy();
  // A section has no draft state.
  expect(within(row('N5')).queryByRole('button', { name: 'Publish' })).toBeNull();

  cleanup();
  api = await show('/authoring/sections/5', section());
  await heading('N5');
  expect(api.GET).toHaveBeenCalledWith('/api/v1/authoring/sections/{id}', {
    params: { path: { id: '5' } },
  });
  expect(within(row('Greetings')).getByText('1 lesson')).toBeTruthy();
  expect(within(row('Greetings')).getByRole('link').getAttribute('href')).toBe(
    '/authoring/units/10',
  );
});

it('leads from a unit into its lessons and back up', async () => {
  await show('/authoring/units/10', unit());
  await heading('Greetings');
  expect(crumbs()).toEqual([
    ['Authoring', '/authoring'],
    ['Japanese', '/authoring/courses/7'],
    ['N5', '/authoring/sections/5'],
  ]);
  expect(within(row('a')).getByRole('link', { name: 'a' }).getAttribute('href')).toBe(
    '/authoring/lessons/1',
  );
});

it('reorders with the move buttons and by drag (FR-220)', async () => {
  const api = await show('/authoring/units/10', unit());
  await heading('Greetings');
  expect(rows('Lessons')).toEqual(['a', 'b', 'c']);

  // The ends cannot move further.
  for (const name of ['Move a up', 'Move c down']) {
    const button = screen.getByRole('button', { name });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button);
  }
  expect(api.PATCH).not.toHaveBeenCalled();

  // Keyboard alternative: the move buttons.
  api.PATCH.mockResolvedValueOnce(unit([lesson(2, 'b', 0), lesson(1, 'a', 1), lesson(3, 'c', 2)]));
  fireEvent.click(screen.getByRole('button', { name: 'Move a down' }));
  await waitFor(() => expect(rows('Lessons')).toEqual(['b', 'a', 'c']));
  expect(api.PATCH).toHaveBeenLastCalledWith('/api/v1/authoring/lessons/{id}', {
    params: { path: { id: '1' } },
    body: { position: 1 },
  });

  // Drag c onto b (index 0).
  api.PATCH.mockResolvedValueOnce(unit([lesson(3, 'c', 0), lesson(2, 'b', 1), lesson(1, 'a', 2)]));
  fireEvent.dragStart(row('c'));
  expect(fireEvent.dragOver(row('b'))).toBe(false); // prevented: a drop is allowed here
  fireEvent.drop(row('b'));
  await waitFor(() => expect(rows('Lessons')).toEqual(['c', 'b', 'a']));
  expect(api.PATCH).toHaveBeenLastCalledWith('/api/v1/authoring/lessons/{id}', {
    params: { path: { id: '3' } },
    body: { position: 0 },
  });

  // A row dropped on itself, a drag that ended elsewhere, and a file from outside move nothing.
  fireEvent.dragStart(row('a'));
  fireEvent.drop(row('a'));
  fireEvent.dragStart(row('a'));
  fireEvent.dragEnd(row('a'));
  expect(fireEvent.dragOver(row('b'))).toBe(true);
  fireEvent.drop(row('b'));
  expect(api.PATCH).toHaveBeenCalledTimes(2);
});

it('adds, renames and deletes lessons (FR-220)', async () => {
  const api = await show('/authoring/units/10', unit());
  await heading('Greetings');

  api.POST.mockResolvedValueOnce(unit([...unit().lessons, lesson(4, 'd', 3)]));
  const add = screen.getByRole('form', { name: 'Add lesson' });
  fill(add, { Key: 'd', Title: 'd', Type: 'grammar' });
  fireEvent.click(within(add).getByRole('button', { name: 'Add lesson' }));
  await screen.findByRole('listitem', { name: 'd' });
  expect(api.POST).toHaveBeenCalledWith('/api/v1/authoring/lessons', {
    body: { unitId: 10, slug: 'd', title: 'd', type: 'grammar' },
  });
  expect((within(add).getByLabelText('Key') as HTMLInputElement).value).toBe('');

  // WCAG 2.4.3: closing the form gives the focus back.
  fireEvent.click(screen.getByRole('button', { name: 'Rename a' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Rename a' }));

  api.PATCH.mockResolvedValueOnce(unit([lesson(1, 'Hello', 0), lesson(2, 'b', 1)]));
  fireEvent.click(screen.getByRole('button', { name: 'Rename a' }));
  fireEvent.change(screen.getByDisplayValue('a'), { target: { value: 'Hello' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await screen.findByRole('listitem', { name: 'Hello' });
  expect(api.PATCH).toHaveBeenLastCalledWith('/api/v1/authoring/lessons/{id}', {
    params: { path: { id: '1' } },
    body: { title: 'Hello' },
  });

  window.confirm = jest.fn(() => false);
  fireEvent.click(screen.getByRole('button', { name: 'Delete b' }));
  expect(api.DELETE).not.toHaveBeenCalled();
  window.confirm = jest.fn(() => true);
  api.DELETE.mockResolvedValueOnce(unit([]));
  fireEvent.click(screen.getByRole('button', { name: 'Delete b' }));
  expect(await screen.findByText('Nothing here yet.')).toBeTruthy();
  expect(rows('Lessons')).toEqual([]);
  expect(api.DELETE).toHaveBeenCalledWith('/api/v1/authoring/lessons/{id}', {
    params: { path: { id: '2' } },
  });
  expect(document.activeElement).toBe(await heading('Greetings'));
});

it('adds and publishes units (FR-225)', async () => {
  const api = await show('/authoring/sections/5', section());
  await heading('N5');
  api.PATCH.mockResolvedValueOnce(section('published'));
  fireEvent.click(within(row('Greetings')).getByRole('button', { name: 'Publish' }));
  expect(await within(row('Greetings')).findByText('Published')).toBeTruthy();
  expect(api.PATCH).toHaveBeenLastCalledWith('/api/v1/authoring/units/{id}', {
    params: { path: { id: '10' } },
    body: { status: 'published' },
  });
  api.PATCH.mockResolvedValueOnce(section());
  fireEvent.click(within(row('Greetings')).getByRole('button', { name: 'Unpublish' }));
  expect(await within(row('Greetings')).findByText('Draft')).toBeTruthy();

  api.POST.mockResolvedValueOnce(section());
  const add = screen.getByRole('form', { name: 'Add unit' });
  fill(add, { Key: 'food', Title: 'Food' });
  fireEvent.click(within(add).getByRole('button', { name: 'Add unit' }));
  await waitFor(() =>
    expect(api.POST).toHaveBeenCalledWith('/api/v1/authoring/units', {
      body: { sectionId: 5, slug: 'food', title: 'Food' },
    }),
  );
});

it('shows the API error when a change fails, and keeps what was typed', async () => {
  const api = await show('/authoring/courses/7', course());
  await heading('Japanese');
  api.POST.mockRejectedValueOnce(
    ApiRequestError.fromResponse(409, {
      error: { code: 'conflict', message: 'That key is already used', details: null },
    }),
  );
  const add = screen.getByRole('form', { name: 'Add section' });
  fill(add, { Key: 'n5', Title: 'Again', Level: 'N5' });
  fireEvent.click(within(add).getByRole('button', { name: 'Add section' }));
  expect((await screen.findByRole('alert')).textContent).toBe('That key is already used');
  expect(api.POST).toHaveBeenCalledWith('/api/v1/authoring/courses/{id}/sections', {
    params: { path: { id: '7' } },
    body: { slug: 'n5', title: 'Again', levelCode: 'N5' },
  });
  expect(within(add).getByDisplayValue('Again')).toBeTruthy();
});

it('never shows a late answer for the page before (#378)', async () => {
  const api = await show('/authoring/units/10', new Promise(() => {}));
  let late: (level: UnitLevel) => void = () => {};
  api.GET.mockImplementation((_path, options) =>
    (options as { params: { path: { id: string } } }).params.path.id === '11'
      ? Promise.resolve(unit([], 'Food'))
      : new Promise((resolve) => (late = resolve)),
  );
  fireEvent.click(screen.getByRole('link', { name: 'Other unit' }));
  await heading('Food');
  await act(async () => late(unit()));
  expect(screen.queryByRole('heading', { name: 'Greetings' })).toBeNull();
});

it('says when a level cannot be loaded, with the way back', async () => {
  await show('/authoring/units/99', Promise.reject(new Error('gone')));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(crumbs()).toEqual([['Authoring', '/authoring']]);
});
