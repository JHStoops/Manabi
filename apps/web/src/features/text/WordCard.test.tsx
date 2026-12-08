import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ApiRequestError } from '@manabi/api-client';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { DefineResult, Item, Tile, User } from '@manabi/core';
import { japanese } from '@manabi/lang-ja';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ApiContext, SessionProvider } from '../../state/session';
import { WordCard } from './WordCard';

// FR-251: "Add to list" on a word card, which sits at the bottom of the screen.

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const water = {
  id: 1,
  key: 'ja:word:水:みず',
  type: 'word',
  levelCode: 'N5',
  data: { written: '水', reading: 'みず', senses: [{ partsOfSpeech: [], meanings: ['water'] }] },
  overrides: {},
} as unknown as Item;
const tiles: Tile[] = [{ surface: '水', base: '水', reading: 'みず', itemId: 1 }];

function mount(item: Item | null, put = jest.fn(() => Promise.resolve({}))) {
  const user = { id: 1, settings: learnerSettingsSchema.parse({ activeCourseId: 3 }) } as User;
  const api = {
    GET: jest.fn((url: string) =>
      Promise.resolve(url === '/api/v1/me' ? user : { lists: [{ id: 7, name: 'Food' }] }),
    ),
    PUT: put,
  };
  const onClose = jest.fn();
  const defined: DefineResult = { tiles: [item], phrases: [] };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <SessionProvider>
        <AppThemeProvider>
          <MemoryRouter>
            <WordCard
              plugin={japanese}
              tiles={tiles}
              index={0}
              defined={defined}
              failed={false}
              onClose={onClose}
            />
          </MemoryRouter>
        </AppThemeProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return { api, onClose };
}

describe('WordCard add to list', () => {
  it('adds the word to a list from the card', async () => {
    const { api } = mount(water);
    fireEvent.click(await screen.findByRole('button', { name: 'Add to list: 水' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Food' }));
    expect((await screen.findByRole('status')).textContent).toBe('Added to Food.');
    expect(api.PUT).toHaveBeenCalledWith('/api/v1/study-lists/{id}/items/{itemKey}', {
      params: { path: { id: '7', itemKey: 'ja:word:水:みず' } },
      body: {},
      });
  });

  it('shows the API error (list full, duplicate) on the card', async () => {
    mount(
      water,
      jest.fn(() => Promise.reject(new ApiRequestError(409, 'conflict', 'This list is full.'))),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Add to list: 水' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Food' }));
    expect((await screen.findByRole('alert')).textContent).toBe('This list is full.');
  });

  it('closes only the menu on Escape, and the card on the next Escape', async () => {
    const { onClose } = mount(water);
    fireEvent.click(await screen.findByRole('button', { name: 'Add to list: 水' }));
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Food' })),
    );
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('offers no list for a word with no item', async () => {
    mount(null);
    await screen.findByText('Not in the dictionary yet.');
    expect(screen.queryByRole('button', { name: /Add to list/ })).toBeNull();
  });
});
