import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import { CourseSelector } from './CourseSelector';
import { ActivePluginProvider } from './state/plugins';
import { ApiContext, SessionProvider } from './state/session';
import { AppThemeProvider } from './theme';
import './i18n';

// FR-261 (#447).
describe('CourseSelector', () => {
  const course = (id: number, plugin: string, title: string, enrolled = true) => ({
    id,
    plugin,
    title,
    enrolled,
    active: id === 1,
    status: 'published',
  });
  const japanese = course(1, 'ja', 'Japanese for English speakers');
  const spanish = course(2, 'es', 'Spanish for English speakers');

  function show(courses: object[], post = jest.fn(() => Promise.resolve({}))) {
    const settings = learnerSettingsSchema.parse({ activeCourseId: 1 });
    const api = {
      GET: (url: string) =>
        Promise.resolve(url === '/api/v1/courses' ? { courses } : { role: 'learner', settings }),
      POST: post,
    };
    render(
      <ApiContext.Provider value={api as unknown as ApiClient}>
        <AppThemeProvider>
          <SessionProvider>
            <MemoryRouter initialEntries={['/library/words/x']}>
              <ActivePluginProvider>
                <CourseSelector />
                <Routes>
                  <Route path="/learn" element={<p>learn page</p>} />
                  <Route path="*" element={<p>word page</p>} />
                </Routes>
              </ActivePluginProvider>
            </MemoryRouter>
          </SessionProvider>
        </AppThemeProvider>
      </ApiContext.Provider>,
    );
    return post;
  }

  beforeEach(() => {
    window.matchMedia = (() => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })) as unknown as typeof window.matchMedia;
  });

  const flagIn = (name: string) =>
    decodeURIComponent(
      screen.getByRole('button', { name }).querySelector('img')!.getAttribute('src')!,
    );

  it('lists the enrolled courses with their flags and switches the active one', async () => {
    const post = show([japanese, spanish, course(3, 'ru', 'Not enrolled', false)]);
    // The plugin's own flag, whatever the web app knows of the language.
    fireEvent.click(await screen.findByRole('button', { name: 'Japanese' }));
    const items = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual(['Japanese', 'Spanish', 'Add a course']);
    expect(flagIn('Spanish')).toContain('#aa151b');

    fireEvent.click(screen.getByRole('button', { name: 'Spanish' }));
    await screen.findByText('learn page');
    expect(post).toHaveBeenCalledWith('/api/v1/courses/{id}/enroll', {
      params: { path: { id: '2' } },
      body: {},
    });
    expect(await screen.findByRole('button', { name: 'Spanish' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Japanese' })).toBeNull();
  });

  it('closes on Escape and on a click outside, and does nothing for the active course', async () => {
    const post = show([japanese, spanish]);
    const button = await screen.findByRole('button', { name: 'Japanese' });
    fireEvent.click(button);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('list')).toBeNull();
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('list')).toBeNull();
    fireEvent.click(button);
    fireEvent.click(screen.getAllByRole('button', { name: 'Japanese' })[1]!);
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByText('word page')).toBeTruthy();
  });

  it('names courses of the same language by title, and says when a switch fails', async () => {
    show(
      [japanese, course(2, 'ja', 'Japanese for travel')],
      jest.fn(() => Promise.reject(new Error('offline'))),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Japanese for English speakers' }));
    fireEvent.click(screen.getByRole('button', { name: 'Japanese for travel' }));
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    expect(screen.getByText('word page')).toBeTruthy();
  });

  // #638
  describe('Add a course', () => {
    let offered = course(3, 'es', 'Spanish for English speakers', false);
    beforeEach(() => {
      offered = course(3, 'es', 'Spanish for English speakers', false);
    });
    const entry = () => screen.getByRole('button', { name: 'Add a course' });

    it('expands to the published courses not enrolled in, with flag and name, and collapses', async () => {
      show([japanese, offered, { ...course(4, 'ja', 'Draft', false), status: 'draft' }]);
      fireEvent.click(await screen.findByRole('button', { name: 'Japanese' }));
      expect(entry().getAttribute('aria-expanded')).toBe('false');
      expect(screen.queryByRole('button', { name: 'Spanish' })).toBeNull();

      fireEvent.click(entry());
      expect(entry().getAttribute('aria-expanded')).toBe('true');
      expect(flagIn('Spanish')).toContain('#aa151b');
      expect(screen.queryByRole('button', { name: 'Draft' })).toBeNull();

      fireEvent.click(entry());
      expect(entry().getAttribute('aria-expanded')).toBe('false');
      expect(screen.queryByRole('button', { name: 'Spanish' })).toBeNull();
    });

    it('enrolls in the chosen course, makes it active and opens Learn', async () => {
      // The server now lists the course as enrolled.
      const post = show(
        [japanese, offered],
        jest.fn(() => Promise.resolve(Object.assign(offered, { enrolled: true }))),
      );
      fireEvent.click(await screen.findByRole('button', { name: 'Japanese' }));
      fireEvent.click(entry());
      fireEvent.click(screen.getByRole('button', { name: 'Spanish' }));
      await screen.findByText('learn page');
      expect(post).toHaveBeenCalledWith('/api/v1/courses/{id}/enroll', {
        params: { path: { id: '3' } },
        body: {},
      });
      expect(await screen.findByRole('button', { name: 'Spanish' })).toBeTruthy();
      expect(screen.queryByRole('list')).toBeNull();
    });

    it('stays mounted on the chosen course, focused, before the course list refreshes', async () => {
      // The refetch still lists the course as not enrolled.
      show([japanese, offered]);
      const button = await screen.findByRole('button', { name: 'Japanese' });
      fireEvent.click(button);
      fireEvent.click(entry());
      fireEvent.click(screen.getByRole('button', { name: 'Spanish' }));
      await screen.findByText('learn page');
      const toggle = await screen.findByRole('button', { name: 'Spanish' });
      expect(screen.queryByRole('list')).toBeNull();
      expect(document.activeElement).toBe(toggle);
      fireEvent.click(toggle);
      expect(screen.getAllByRole('button', { name: 'Japanese' })).toHaveLength(1);
    });

    it('points aria-controls at the labelled nested list only while expanded', async () => {
      show([japanese, offered]);
      fireEvent.click(await screen.findByRole('button', { name: 'Japanese' }));
      expect(entry().hasAttribute('aria-controls')).toBe(false);

      fireEvent.click(entry());
      const list = screen.getByRole('list', { name: 'Add a course' });
      expect(entry().getAttribute('aria-controls')).toBe(list.id);
      expect(list.id).not.toBe('');
      expect(list.textContent).toBe('Spanish');

      fireEvent.click(entry());
      expect(entry().hasAttribute('aria-controls')).toBe(false);
    });

    it('says so when enrolling fails', async () => {
      show(
        [japanese, offered],
        jest.fn(() => Promise.reject(new Error('offline'))),
      );
      fireEvent.click(await screen.findByRole('button', { name: 'Japanese' }));
      fireEvent.click(entry());
      fireEvent.click(screen.getByRole('button', { name: 'Spanish' }));
      await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
      expect(screen.getByText('word page')).toBeTruthy();
    });

    it('is hidden when no course is available', async () => {
      show([japanese, spanish, { ...offered, status: 'draft' }]);
      fireEvent.click(await screen.findByRole('button', { name: 'Japanese' }));
      expect(screen.queryByRole('button', { name: 'Add a course' })).toBeNull();
    });

    it('is collapsed again when the selector is reopened', async () => {
      show([japanese, offered]);
      const button = await screen.findByRole('button', { name: 'Japanese' });
      fireEvent.click(button);
      fireEvent.click(entry());
      fireEvent.click(button);
      fireEvent.click(button);
      expect(entry().getAttribute('aria-expanded')).toBe('false');
    });

    it('closes on Escape with focus back on the selector', async () => {
      show([japanese, offered]);
      const button = await screen.findByRole('button', { name: 'Japanese' });
      fireEvent.click(button);
      fireEvent.click(entry());
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('list')).toBeNull();
      expect(document.activeElement).toBe(button);
    });
  });

  it('shows nothing before the learner is enrolled in a course', async () => {
    show([]);
    await screen.findByText('word page');
    expect(screen.queryByRole('group')).toBeNull();
  });
});
