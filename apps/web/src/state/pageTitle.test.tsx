import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import '../i18n';
import { PageTitle, PageTitleProvider } from './pageTitle';

// NFR-30 (WCAG 2.4.2, 4.1.3): each screen names the tab, and is said when it is come to.

afterEach(cleanup);

function mount(path = '/') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <PageTitleProvider>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <PageTitle title="Today" />
                <Link to="/kanji">Kanji</Link>
              </>
            }
          />
          <Route path="/start" element={<Navigate to="/" replace />} />
          <Route path="/kanji" element={<PageTitle title="How to read 水" lang="ja" />} />
        </Routes>
      </PageTitleProvider>
    </MemoryRouter>,
  );
}

it('names the tab, and says a screen only when it is come to from another', () => {
  mount();
  expect(document.title).toBe('Today · Manabi');
  // The browser says the title of a page that loads.
  expect(screen.getByTestId('route-announcer').textContent).toBe('');

  fireEvent.click(screen.getByRole('link', { name: 'Kanji' }));
  expect(document.title).toBe('How to read 水 · Manabi');
  const said = screen.getByTestId('route-announcer');
  expect(said.textContent).toBe('How to read 水');
  expect(said.querySelector('[lang=ja]')!.textContent).toBe('水');
});

it('counts a redirect while the page loads as part of the load', () => {
  mount('/start');
  expect(document.title).toBe('Today · Manabi');
  expect(screen.getByTestId('route-announcer').textContent).toBe('');
});
