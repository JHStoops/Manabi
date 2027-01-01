import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ApiRequestError } from '@manabi/api-client';
import type { ApiClient } from '@manabi/api-client';
import type { BlockedWord, SupplementaryWord } from '@manabi/core';
import '../../i18n';
import { ApiContext, SessionProvider } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import { BlockedWordsPanel, SupplementaryWordsPanel } from './WordListsPanels';

// Component tests for the word list admin screens (#118): FR-234, FR-237.

beforeEach(() => {
  window.confirm = jest.fn(() => true);
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

function fakeApi(get: Record<string, unknown>) {
  return {
    GET: jest.fn((path: string) =>
      path === '/api/v1/me'
        ? Promise.resolve({ id: 1, role: 'admin' })
        : Promise.resolve(get[path]),
    ),
    POST: jest.fn(() => Promise.resolve(undefined)),
    PATCH: jest.fn(() => Promise.resolve(undefined)),
    DELETE: jest.fn(() => Promise.resolve(undefined)),
  };
}

function show(ui: JSX.Element, api: ReturnType<typeof fakeApi>) {
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <AppThemeProvider>
        <MemoryRouter>
          <SessionProvider>{ui}</SessionProvider>
        </MemoryRouter>
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
}

const SUPPLEMENTARY = '/api/v1/authoring/word-lists/supplementary-words';
const BLOCKED = '/api/v1/authoring/word-lists/blocked-words';

const list = (words: SupplementaryWord[], total = words.length, levels = ['N4', 'N5']) => ({
  words,
  total,
  levels,
});

const word = (over: Partial<SupplementaryWord>): SupplementaryWord => ({
  id: 1,
  course: 'ja-en',
  level: 'N5',
  written: '先生',
  reading: 'せんせい',
  note: null,
  ...over,
});

describe('SupplementaryWordsPanel', () => {
  const words = [word({}), word({ id: 2, level: 'N4', written: '医者', reading: 'いしゃ' })];

  it('filters by level', async () => {
    const api = fakeApi({ [SUPPLEMENTARY]: list(words) });
    show(<SupplementaryWordsPanel />, api);
    await screen.findByText('先生');
    expect(screen.getByText('医者')).toBeTruthy();

    api.GET.mockResolvedValue(list(words.slice(1)));
    fireEvent.change(screen.getByLabelText('Level', { selector: 'select' }), {
      target: { value: 'N4' },
    });
    await waitFor(() => expect(screen.queryByText('先生')).toBeNull());
    expect(screen.getByText('医者')).toBeTruthy();
    expect(api.GET).toHaveBeenLastCalledWith(SUPPLEMENTARY, {
      params: { query: { page: 1, level: 'N4' } },
    });
  });

  it('adds, edits and removes words', async () => {
    const api = fakeApi({ [SUPPLEMENTARY]: list(words) });
    show(<SupplementaryWordsPanel />, api);
    await screen.findByText('先生');

    fireEvent.change(screen.getByLabelText('Course key'), { target: { value: 'ja-en' } });
    fireEvent.change(screen.getByLabelText('Level', { selector: 'input' }), {
      target: { value: 'N5' },
    });
    fireEvent.change(screen.getByLabelText('Written form'), { target: { value: '学校' } });
    fireEvent.change(screen.getByLabelText('Reading'), { target: { value: 'がっこう' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add word' }));
    await screen.findByText('先生');
    expect(api.POST).toHaveBeenCalledWith(SUPPLEMENTARY, {
      body: { course: 'ja-en', level: 'N5', written: '学校', reading: 'がっこう' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Edit 先生' }));
    fireEvent.change(screen.getByLabelText('Note (optional)'), { target: { value: 'teacher' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save word' }));
    await screen.findByRole('button', { name: 'Add word' });
    expect(api.PATCH).toHaveBeenCalledWith(`${SUPPLEMENTARY}/{id}`, {
      params: { path: { id: '1' } },
      body: { level: 'N5', written: '先生', reading: 'せんせい', note: 'teacher' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Remove 医者' }));
    await screen.findByText('医者');
    expect(api.DELETE).toHaveBeenCalledWith(`${SUPPLEMENTARY}/{id}`, {
      params: { path: { id: '2' } },
    });
  });

  // #391: removing the last word of the filtered level falls back to all levels.
  it('shows the remaining words when the filtered level has no words left', async () => {
    const api = fakeApi({ [SUPPLEMENTARY]: list(words) });
    api.DELETE.mockImplementation(() => {
      api.GET.mockResolvedValue(list(words.slice(0, 1), 1, ['N5']));
      return Promise.resolve(undefined);
    });
    show(<SupplementaryWordsPanel />, api);
    await screen.findByText('先生');
    fireEvent.change(screen.getByLabelText('Level', { selector: 'select' }), {
      target: { value: 'N4' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Remove 医者' }));
    await waitFor(() => expect(screen.queryByText('医者')).toBeNull());
    expect(await screen.findByText('先生')).toBeTruthy();
  });

  it('pages through the words and steps back when a page empties (FR-234)', async () => {
    const page1 = Array.from({ length: 20 }, (_, i) => word({ id: i + 1, written: `一${i}` }));
    const last = word({ id: 99, written: '最後' });
    const api = fakeApi({});
    api.GET.mockImplementation(((path: string, opts?: { params: { query: { page: number } } }) =>
      Promise.resolve(
        path === '/api/v1/me'
          ? { id: 1, role: 'admin' }
          : opts?.params.query.page === 2
            ? list([last], 21)
            : list(page1, 21),
      )) as never);
    show(<SupplementaryWordsPanel />, api);
    await screen.findByText('一0');
    expect(screen.getByText('Page 1 of 2')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Previous page' }).getAttribute('aria-disabled'),
    ).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByText('最後');
    expect(api.GET).toHaveBeenLastCalledWith(SUPPLEMENTARY, { params: { query: { page: 2 } } });
    expect(screen.getByRole('button', { name: 'Next page' }).getAttribute('aria-disabled')).toBe(
      'true',
    );
    expect(
      screen.getByRole('button', { name: 'Previous page' }).getAttribute('aria-disabled'),
    ).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    await screen.findByText('一0');
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByText('最後');

    // Removing the last word of page 2: the reload comes back empty, so go back to page 1.
    api.GET.mockImplementation(((path: string, opts?: { params: { query: { page: number } } }) =>
      Promise.resolve(
        path === '/api/v1/me'
          ? { id: 1, role: 'admin' }
          : opts?.params.query.page === 2
            ? list([], 20)
            : list(page1, 20),
      )) as never);
    fireEvent.click(screen.getByRole('button', { name: 'Remove 最後' }));
    await screen.findByText('一0');
    expect(screen.queryByRole('navigation', { name: 'Pages' })).toBeNull();
  });

  // FR-234: paging controls and the stale-response guard.
  describe('paging', () => {
    const page1 = Array.from({ length: 20 }, (_, i) => word({ id: i + 1, written: `一${i}` }));
    const last = word({ id: 99, written: '最後' });
    type Opts = { params: { query: { page: number; level?: string } } };
    const pagedApi = (respond: (page: number, level?: string) => Promise<unknown>) => {
      const api = fakeApi({});
      api.GET.mockImplementation(((path: string, opts?: Opts) =>
        path === '/api/v1/me'
          ? Promise.resolve({ id: 1, role: 'admin' })
          : respond(opts!.params.query.page, opts!.params.query.level)) as never);
      return api;
    };
    const calls = (api: ReturnType<typeof fakeApi>) =>
      api.GET.mock.calls.filter((c) => (c as unknown[])[0] === SUPPLEMENTARY).length;

    it('ignores a page response that lands after a newer request', async () => {
      const pending: Record<number, (v: unknown) => void> = {};
      let first = true;
      const api = pagedApi((page) =>
        first && page === 1
          ? ((first = false), Promise.resolve(list(page1, 21)))
          : new Promise((r) => {
              pending[page === 2 ? 2 : 1] = r;
            }),
      );
      show(<SupplementaryWordsPanel />, api);
      await screen.findByText('一0');
      fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
      await waitFor(() => expect(pending[2]).toBeDefined());
      fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
      await waitFor(() => expect(pending[1]).toBeDefined());
      pending[1]!(list(page1, 21));
      await screen.findByText('一0');
      pending[2]!(list([last], 21));
      await new Promise((r) => setTimeout(r, 0));
      expect(screen.queryByText('最後')).toBeNull();
      expect(screen.getByText('Page 1 of 2')).toBeTruthy();
    });

    it('keeps focus and sends no request from a disabled end button', async () => {
      const api = pagedApi((page) =>
        Promise.resolve(page === 2 ? list([last], 21) : list(page1, 21)),
      );
      show(<SupplementaryWordsPanel />, api);
      await screen.findByText('一0');
      const status = screen.getByRole('status');
      expect(status.textContent).toBe('Page 1 of 2');

      const prev = screen.getByRole('button', { name: 'Previous page' });
      prev.focus();
      const before = calls(api);
      fireEvent.click(prev);
      expect(document.activeElement).toBe(prev);
      expect(calls(api)).toBe(before);

      fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
      await screen.findByText('最後');
      const next = screen.getByRole('button', { name: 'Next page' });
      next.focus();
      const after = calls(api);
      fireEvent.click(next);
      expect(document.activeElement).toBe(next);
      expect(calls(api)).toBe(after);
      expect(screen.getByRole('status').textContent).toBe('Page 2 of 2');
    });

    it('returns to page 1 when the level filter changes on page 2', async () => {
      const api = pagedApi((page, level) =>
        Promise.resolve(
          level === 'N4' ? list(words, 2) : page === 2 ? list([last], 21) : list(page1, 21),
        ),
      );
      show(<SupplementaryWordsPanel />, api);
      await screen.findByText('一0');
      fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
      await screen.findByText('最後');
      fireEvent.change(screen.getByLabelText('Level', { selector: 'select' }), {
        target: { value: 'N4' },
      });
      await screen.findByText('医者');
      expect(api.GET).toHaveBeenLastCalledWith(SUPPLEMENTARY, {
        params: { query: { page: 1, level: 'N4' } },
      });
    });
  });

  it('shows an API error', async () => {
    const api = fakeApi({ [SUPPLEMENTARY]: list(words) });
    api.POST.mockRejectedValueOnce(
      new ApiRequestError(409, 'conflict', 'That word is already on the list'),
    );
    show(<SupplementaryWordsPanel />, api);
    await screen.findByText('先生');
    for (const [label, value] of [
      ['Course key', 'ja-en'],
      ['Written form', '先生'],
      ['Reading', 'せんせい'],
    ] as const) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    fireEvent.change(screen.getByLabelText('Level', { selector: 'input' }), {
      target: { value: 'N5' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add word' }));
    expect(await screen.findByText('That word is already on the list')).toBeTruthy();
  });
});

it('does nothing when a word-list remove is cancelled (#379)', async () => {
  window.confirm = jest.fn(() => false);
  const api = fakeApi({
    [SUPPLEMENTARY]: list([word({})]),
    [BLOCKED]: { words: [{ id: 3, lang: 'ja', word: '馬鹿' }] },
  });
  show(
    <>
      <SupplementaryWordsPanel />
      <BlockedWordsPanel />
    </>,
    api,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Remove 先生' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Unblock 馬鹿' }));
  expect(window.confirm).toHaveBeenCalledTimes(2);
  expect(api.DELETE).not.toHaveBeenCalled();
});

describe('BlockedWordsPanel', () => {
  const words: BlockedWord[] = [{ id: 3, lang: 'ja', word: '馬鹿' }];

  it('lists, adds and removes blocked words', async () => {
    const api = fakeApi({ [BLOCKED]: { words } });
    show(<BlockedWordsPanel />, api);
    const row = (await screen.findByText('馬鹿')).closest('tr')!;
    expect(within(row).getByText('ja')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Language code'), { target: { value: 'ja' } });
    fireEvent.change(screen.getByLabelText('Word'), { target: { value: '阿呆' } });
    fireEvent.click(screen.getByRole('button', { name: 'Block word' }));
    await screen.findByText('馬鹿');
    expect(api.POST).toHaveBeenCalledWith(BLOCKED, { body: { lang: 'ja', word: '阿呆' } });

    fireEvent.click(screen.getByRole('button', { name: 'Unblock 馬鹿' }));
    await screen.findByText('馬鹿');
    expect(api.DELETE).toHaveBeenCalledWith(`${BLOCKED}/{id}`, { params: { path: { id: '3' } } });
  });
});
