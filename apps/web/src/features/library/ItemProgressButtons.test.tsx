import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ApiClient } from '@manabi/api-client';
import type { LibraryItemDetail } from '@manabi/core';
import '../../i18n';
import { ApiContext } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import { ItemProgressButtons } from './ItemProgressButtons';

// FR-116: reset to stage 1 or retire, from an item's detail page.

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

const item = (stage: number | null) =>
  ({
    id: 1,
    key: 'ja:word:水:みず',
    type: 'word',
    levelCode: 'N5',
    data: {},
    stage,
    taught: true,
    note: null,
    facets: [],
    links: [],
    sentences: [],
  }) as LibraryItemDetail;

const facets = [{ facet: 'meaning', stage: 8, dueAt: null }];

function show(stage: number | null, PATCH = jest.fn(() => Promise.resolve({ facets }))) {
  const onChange = jest.fn();
  render(
    <ApiContext.Provider value={{ PATCH } as unknown as ApiClient}>
      <AppThemeProvider>
        <ItemProgressButtons item={item(stage)} onChange={onChange} />
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
  return { PATCH, onChange };
}

describe('ItemProgressButtons', () => {
  it('retires the item after confirming and shows the new stage', async () => {
    jest.spyOn(window, 'confirm').mockReturnValue(true);
    const { PATCH, onChange } = show(3);
    fireEvent.click(screen.getByRole('button', { name: 'Retire' }));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(PATCH).toHaveBeenCalledWith('/api/v1/items/{key}/progress', {
      params: { path: { key: 'ja:word:水:みず' } },
      body: { action: 'retire' },
    });
    expect(onChange.mock.calls[0][0]).toMatchObject({ stage: 8, facets });
  });

  it('does nothing when the learner cancels, and says so when saving fails', async () => {
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
    const { PATCH } = show(
      3,
      jest.fn(() => Promise.reject(new Error('down'))),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reset to stage 1' }));
    expect(PATCH).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Reset to stage 1' }));
    expect((await screen.findByRole('alert')).textContent).toContain('could not be saved');
  });

  it('offers only the moves that change something', () => {
    const { container } = render(
      <ApiContext.Provider value={{} as ApiClient}>
        <ItemProgressButtons item={item(null)} onChange={() => {}} />
      </ApiContext.Provider>,
    );
    expect(container.textContent).toBe('');
    show(8);
    expect(screen.queryByRole('button', { name: 'Retire' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Reset to stage 1' })).toBeTruthy();
  });
});
