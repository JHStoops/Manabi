import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ApiRequestError } from '@manabi/api-client';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { User } from '@manabi/core';
import '../../i18n';
import { ApiContext, SessionProvider, useSession } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import DataSettings from './DataSettings';

// FR-008, Product Spec section 11: the Data settings group.

beforeEach(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const user = { id: 1, role: 'learner', settings: learnerSettingsSchema.parse({}) } as User;

function Status() {
  return <p data-testid="session">{useSession().status}</p>;
}

function mount(del: jest.Mock) {
  const api = { GET: () => Promise.resolve(user), DELETE: del } as unknown as ApiClient;
  render(
    <ApiContext.Provider value={api}>
      <AppThemeProvider>
        <SessionProvider>
          <Status />
          <DataSettings />
        </SessionProvider>
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
}

const deleteButton = () => screen.getByRole('button', { name: 'Delete my account' });

describe('DataSettings', () => {
  it('links to the JSON export', async () => {
    mount(jest.fn());
    await screen.findByText('signedIn');
    screen.getByRole('heading', { name: 'Data' });
    const link = screen.getByRole('link', { name: 'Export my progress' });
    expect(link.getAttribute('href')).toBe('/api/v1/me/export');
    expect(link.getAttribute('download')).toBe('manabi-export.json');
  });

  it('deletes the account with the password and signs out', async () => {
    const del = jest.fn(() => Promise.resolve(null));
    mount(del);
    await screen.findByText('signedIn');
    expect(deleteButton().getAttribute('aria-disabled')).toBe('true');
    fireEvent.change(screen.getByLabelText('Your password'), { target: { value: 'secret' } });
    fireEvent.click(deleteButton());
    await screen.findByText('signedOut');
    expect(del).toHaveBeenCalledWith('/api/v1/me', { body: { password: 'secret' } });
  });

  it('says why a delete was refused and stays signed in', async () => {
    mount(
      jest.fn(() =>
        Promise.reject(
          new ApiRequestError(400, 'validation_failed', 'The password is wrong', undefined),
        ),
      ),
    );
    await screen.findByText('signedIn');
    fireEvent.change(screen.getByLabelText('Your password'), { target: { value: 'nope' } });
    fireEvent.click(deleteButton());
    expect((await screen.findByRole('alert')).textContent).toBe('The password is wrong');
    screen.getByText('signedIn');
    expect(deleteButton()).toHaveProperty('disabled', false);
  });
});
