import type { ApiClient } from '@manabi/api-client';
import type { User } from '@manabi/core';
import type { Screen, fireEvent as FireEvent } from '@testing-library/react/pure';

// Records whether the admin chunk was loaded in the current test.
const mockAdminLoaded = jest.fn();
jest.mock('./features/admin/AdminPage', () => {
  mockAdminLoaded();
  return { __esModule: true, default: () => <h1>admin chunk</h1> };
});

let cleanup = () => {};
let fireEvent: typeof FireEvent;
let screen: Screen;
beforeEach(() => {
  // Fresh modules per test, so App's lazy chunks start unloaded and tests do not depend on order.
  jest.resetModules();
  mockAdminLoaded.mockClear();
});
afterEach(() => cleanup());

async function renderApp(
  path: string,
  role: User['role'] | null,
  wide = false,
  mustChangePassword = false,
  // While `down.current` holds, GET /me fails like a network error instead of with a 401.
  down = { current: false },
  // While `expired.current` holds, every request fails with a 401, as after the cookie expires.
  expired = { current: false },
) {
  const rtl = await import('@testing-library/react/pure');
  const { MemoryRouter } = await import('react-router-dom');
  const { App } = await import('./App');
  const { ApiContext, SessionProvider } = await import('./state/session');
  // After resetModules, so it is the class the session module checks against.
  const { ApiRequestError } = await import('@manabi/api-client');
  const { AppThemeProvider } = await import('./theme');
  cleanup = rtl.cleanup;
  screen = rtl.screen;
  fireEvent = rtl.fireEvent;

  window.matchMedia = ((query: string) => ({
    matches: query === '(min-width: 768px)' && wide,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  const api = {
    GET: (url: string) =>
      expired.current
        ? Promise.reject(new ApiRequestError(401, 'unauthenticated', 'Sign in'))
        : down.current && url === '/api/v1/me'
          ? Promise.reject(new TypeError('Failed to fetch'))
          : !role
            ? Promise.reject(new ApiRequestError(401, 'unauthenticated', 'Sign in'))
            : url === '/api/v1/courses'
              ? Promise.resolve({ courses: [] })
              : url === '/api/v1/me/achievements'
                ? Promise.resolve({ achievements: [] })
                : Promise.resolve({ role, mustChangePassword } as User),
  } as unknown as ApiClient;
  rtl.render(
    <ApiContext.Provider value={api}>
      <AppThemeProvider>
        <MemoryRouter initialEntries={[path]}>
          <SessionProvider>
            <App />
          </SessionProvider>
        </MemoryRouter>
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
}

describe('App shell', () => {
  it('shows a bottom tab bar below 768 px with five keyboard-reachable tabs (IF-01, IF-03)', async () => {
    await renderApp('/learn', 'learner');
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(nav.getAttribute('data-layout')).toBe('tab-bar');
    expect(nav.previousElementSibling?.tagName).toBe('MAIN');
    const links = Array.from(nav.querySelectorAll('a'));
    expect(links.map((link) => link.textContent)).toEqual([
      'Learn',
      'Review',
      'Library',
      'Social',
      'Profile',
    ]);
    for (const link of links) {
      expect(link.getAttribute('href')).toMatch(/^\//);
      expect(link.tabIndex).toBe(0);
    }
  });

  it('shows a side rail at 768 px and above (IF-01)', async () => {
    await renderApp('/learn', 'learner', true);
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(nav.getAttribute('data-layout')).toBe('rail');
    expect(nav.nextElementSibling?.tagName).toBe('MAIN');
  });

  it('offers a skip link to the main content before the rail (IF-03)', async () => {
    await renderApp('/learn', 'learner', true);
    const skip = await screen.findByRole('link', { name: 'Skip to content' });
    const main = document.querySelector('main')!;
    expect(skip.getAttribute('href')).toBe(`#${main.id}`);
    expect(main.tabIndex).toBe(-1);
  });

  it('hides the admin entry from learners and never loads the admin chunk for them', async () => {
    await renderApp('/admin', 'learner');
    expect(await screen.findByRole('heading', { name: 'Learn' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
    expect(mockAdminLoaded).not.toHaveBeenCalled();
  });

  it('shows the admin entry and admin area to admins', async () => {
    await renderApp('/admin', 'admin');
    expect(await screen.findByRole('heading', { name: 'admin chunk' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Admin' })).toBeTruthy();
    expect(mockAdminLoaded).toHaveBeenCalled();
  });

  // #243, IF-03: the decorative icon adds nothing to the accessible name.
  it('gives every tab, admin included, an aria-hidden icon and its label as its only name', async () => {
    await renderApp('/learn', 'admin');
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    const names = ['Learn', 'Review', 'Library', 'Social', 'Profile', 'Admin'];
    for (const name of names) {
      const link = screen.getByRole('link', { name });
      expect(nav.contains(link)).toBe(true);
      expect(link.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    }
    expect(nav.querySelectorAll('a')).toHaveLength(names.length);
  });

  it('sends signed-out visitors to sign in', async () => {
    await renderApp('/learn', null);
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  // #363: a session that expires while the app is open is noticed on the next request.
  it('moves to sign-in when any later request answers 401', async () => {
    const expired = { current: false };
    await renderApp('/learn', 'learner', false, false, undefined, expired);
    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeTruthy();
    expired.current = true;
    fireEvent.click(screen.getByRole('link', { name: 'Review' }));
    // The Review page's GET /reviews/summary is the first request after the cookie expired.
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('says the server cannot be reached, not signed out, then retries', async () => {
    const down = { current: true };
    await renderApp('/learn', 'learner', false, false, down);
    expect((await screen.findByRole('alert')).textContent).toBe('Cannot reach the server.');
    expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull();
    down.current = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('treats a 5xx from /me as unreachable, not signed out', async () => {
    const rtl = await import('@testing-library/react/pure');
    const { ApiRequestError } = await import('@manabi/api-client');
    const { ApiContext, SessionProvider, useSession } = await import('./state/session');
    cleanup = rtl.cleanup;
    const api = {
      GET: () => Promise.reject(new ApiRequestError(503, 'internal_error', 'Down')),
    } as unknown as ApiClient;
    const Status = () => <p>{useSession().status}</p>;
    rtl.render(
      <ApiContext.Provider value={api}>
        <SessionProvider>
          <Status />
        </SessionProvider>
      </ApiContext.Provider>,
    );
    expect(await rtl.screen.findByText('unreachable')).toBeTruthy();
  });

  // FR-005
  it.each(['/learn', '/profile', '/admin', '/lesson/1', '/nowhere'])(
    'sends a session with a temporary password from %s to change-password',
    async (path) => {
      await renderApp(path, 'admin', false, true);
      expect(await screen.findByRole('heading', { name: 'Choose a new password' })).toBeTruthy();
      expect(screen.queryByRole('navigation')).toBeNull();
    },
  );

  it('shows the accept-invite page to signed-out visitors without signing in', async () => {
    await renderApp('/invite#some-token', null);
    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeTruthy();
  });
});
