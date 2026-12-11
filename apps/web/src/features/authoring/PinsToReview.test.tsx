import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ApiClient } from '@manabi/api-client';
import type { PinToReview } from '@manabi/core';
import '../../i18n';
import { ApiContext } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import { PinsToReview } from './PinsToReview';

// Component tests for the pins to review (#305): FR-229.

beforeEach(() => {
  window.confirm = jest.fn(() => true);
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

const pin = (
  id: number,
  at: { itemId?: number; lessonId?: number },
  reason: PinToReview['reason'] = 'edited',
): PinToReview => ({
  id,
  reason,
  type: 'typed_answer',
  payload: {
    prompt: `Edited ${id}`,
    answerLanguage: 'base',
    accept: [{ text: 'life' }, { text: 'raw' }],
  },
  itemId: at.itemId ?? null,
  itemKey: at.itemId ? 'ja:word:生:せい' : null,
  lessonId: at.lessonId ?? null,
  lessonTitle: at.lessonId ? 'Lesson 1' : null,
});

function show(lists: PinToReview[][]) {
  const api = {
    GET: jest.fn(() => Promise.resolve({ items: lists.shift() ?? [] })),
    POST: jest.fn(() => Promise.resolve({ items: [] })),
    DELETE: jest.fn(() => Promise.resolve({})),
  };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <AppThemeProvider>
        <PinsToReview />
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
  return api;
}

it('shows nothing while no pin needs review', async () => {
  const api = show([[]]);
  await waitFor(() => expect(api.GET).toHaveBeenCalled());
  expect(screen.queryByRole('heading', { name: 'Pins to review' })).toBeNull();
});

it('keeps a pin, and removes item and lesson pins through their own delete', async () => {
  const item = pin(5, { itemId: 9 });
  const lesson = pin(6, { lessonId: 3 });
  const api = show([[item, lesson], [lesson], []]);
  expect(await screen.findByText('Edited 5')).toBeTruthy();
  expect(screen.getByText('ja:word:生:せい')).toBeTruthy();
  expect(screen.getByText('Lesson 1')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Keep typed_answer Edited 5' }));
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('The pin was kept.'));
  expect(api.POST).toHaveBeenCalledWith('/api/v1/authoring/pins/{id}/keep', {
    params: { path: { id: '5' } },
    body: {},
  });
  expect(screen.queryByText('Edited 5')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Pins to review' }));

  fireEvent.click(screen.getByRole('button', { name: 'Remove typed_answer Edited 6' }));
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('The pin was removed.'));
  expect(api.DELETE).toHaveBeenCalledWith('/api/v1/authoring/exercises/{id}', {
    params: { path: { id: '6' } },
  });
});

it('does nothing when removing a pin is cancelled (#379)', async () => {
  window.confirm = jest.fn(() => false);
  const api = show([[pin(5, { itemId: 9 })]]);
  fireEvent.click(await screen.findByRole('button', { name: 'Remove typed_answer Edited 5' }));
  expect(window.confirm).toHaveBeenCalled();
  expect(api.DELETE).not.toHaveBeenCalled();
});

it('removes an item-level pin from its item', async () => {
  const api = show([[pin(5, { itemId: 9 })], []]);
  fireEvent.click(await screen.findByRole('button', { name: 'Remove typed_answer Edited 5' }));
  await waitFor(() =>
    expect(api.DELETE).toHaveBeenCalledWith('/api/v1/authoring/items/{id}/exercises/{exerciseId}', {
      params: { path: { id: '9', exerciseId: '5' } },
    }),
  );
});

it('shows why an action failed', async () => {
  const api = show([[pin(5, { itemId: 9 })]]);
  api.POST.mockRejectedValueOnce(new Error('boom'));
  fireEvent.click(await screen.findByRole('button', { name: 'Keep typed_answer Edited 5' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByText('Edited 5')).toBeTruthy();
});

it('shows why a pin is listed and its answers, and offers no keep for a lost sentence', async () => {
  show([[pin(5, { itemId: 9 }, 'no_sentence')]]);
  expect(await screen.findByText('life, raw')).toBeTruthy();
  expect(
    screen.getByText('Its sentence is gone, so it can never stand for a generated question again.'),
  ).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Keep/ })).toBeNull();
  expect(screen.getByRole('button', { name: 'Remove typed_answer Edited 5' })).toBeTruthy();
});
