import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ApiRequestError } from '@manabi/api-client';
import type { ApiClient } from '@manabi/api-client';
import { learnerSettingsSchema } from '@manabi/core';
import type { DefineResult, Item, Tile, User } from '@manabi/core';
import { japanese } from '@manabi/lang-ja';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ApiContext, SessionProvider } from '../../state/session';
import { SpeechProvider } from '../audio/speech';
import { WordCard } from './WordCard';

// FR-250: "Add to list" on a word card; FR-093: its placement by the word and speech buttons.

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

function mount(
  item: Item | null,
  put = jest.fn(() => Promise.resolve({})),
  box = { left: 20, top: 100, bottom: 120 },
  provided = false,
) {
  const user = { id: 1, settings: learnerSettingsSchema.parse({ activeCourseId: 3 }) } as User;
  const api = {
    GET: jest.fn((url: string) =>
      Promise.resolve(url === '/api/v1/me' ? user : { lists: [{ id: 7, name: 'Food' }] }),
    ),
    PUT: put,
  };
  const onClose = jest.fn();
  const defined: DefineResult = { tiles: [item], phrases: [] };
  const anchor = document.createElement('span');
  anchor.getBoundingClientRect = () => box as DOMRect;
  const card = (
    <WordCard
      plugin={japanese}
      tiles={tiles}
      index={0}
      anchor={anchor}
      defined={defined}
      failed={false}
      onClose={onClose}
    />
  );
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <SessionProvider>
        <AppThemeProvider>
          <MemoryRouter>
            {provided ? <SpeechProvider locale="ja-JP">{card}</SpeechProvider> : card}
          </MemoryRouter>
        </AppThemeProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return { api, onClose, box };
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

describe('WordCard placement and speech', () => {
  const height = jest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get');
  const width = jest.spyOn(HTMLElement.prototype, 'offsetWidth', 'get');
  beforeEach(() => {
    height.mockReturnValue(200);
    width.mockReturnValue(300);
    window.innerHeight = 600;
    Object.defineProperty(document.documentElement, 'clientWidth', {
      value: 400,
      configurable: true,
    });
  });
  afterAll(() => {
    height.mockRestore();
    width.mockRestore();
  });
  const panel = () => screen.getByRole('dialog') as HTMLElement;

  it('opens just below the word', () => {
    mount(water);
    expect(panel().style.top).toBe('128px');
    expect(panel().style.left).toBe('20px');
  });

  it('opens above the word when there is no room below, with the menu opening upward', async () => {
    mount(water, undefined, { left: 20, top: 450, bottom: 470 });
    expect(panel().style.bottom).toBe('158px');
    expect(panel().style.top).toBe('');
    fireEvent.click(await screen.findByRole('button', { name: 'Add to list: 水' }));
    const item = await screen.findByRole('menuitem', { name: 'Food' });
    const menu = item.parentElement!.parentElement!.classList[0];
    expect(
      [...document.styleSheets].map((s) => [...s.cssRules].map((r) => r.cssText).join('')).join(''),
    ).toMatch(new RegExp(String.raw`\.${menu} \{[^}]*bottom: 100%`));
  });

  it('is pinned on screen when it fits neither way', () => {
    window.innerHeight = 150;
    mount(water);
    expect(panel().style.top).toBe('12px');
  });

  it('is kept on screen at the edges', () => {
    mount(water, undefined, { left: 390, top: 100, bottom: 120 });
    expect(panel().style.left).toBe('88px');
    cleanup();
    mount(water, undefined, { left: 2, top: 100, bottom: 120 });
    expect(panel().style.left).toBe('12px');
  });

  it('follows the word on reflow and on scrolling of any container', () => {
    const { box } = mount(water);
    box.left = 50;
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(panel().style.left).toBe('50px');
    box.bottom = 140;
    fireEvent.scroll(document.body);
    expect(panel().style.top).toBe('148px');
  });

  it('keeps above or below when the screen is resized', () => {
    mount(water, undefined, { left: 20, top: 450, bottom: 470 });
    window.innerHeight = 1000;
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(panel().style.bottom).toBe('558px');
  });

  it('is placed again when its own height changes', () => {
    let changed = () => {};
    const original = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      constructor(callback: () => void) {
        changed = callback;
      }
      observe() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    window.innerHeight = 300;
    mount(water);
    expect(panel().style.top).toBe('88px');
    height.mockReturnValue(100);
    act(() => changed());
    expect(panel().style.top).toBe('128px');
    globalThis.ResizeObserver = original;
  });

  it('focuses the close button, and closes with it', () => {
    const { onClose } = mount(water);
    const close = screen.getByRole('button', { name: 'Close word card' });
    expect(document.activeElement).toBe(close);
    fireEvent.click(close);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('uses the speech of the page it opens on', () => {
    mount(water, undefined, undefined, true);
    expect(screen.getAllByRole('button', { name: /^Play/ })).toHaveLength(2);
  });

  it('has speech buttons for an item, and none for a tile with no item and no voice', () => {
    mount(water);
    expect(screen.getAllByRole('button', { name: /^Play/ })).toHaveLength(2);
    cleanup();
    mount(null);
    expect(screen.queryByRole('button', { name: /^Play/ })).toBeNull();
  });
});
