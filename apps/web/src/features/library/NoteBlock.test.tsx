import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ApiClient } from '@manabi/api-client';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ApiContext } from '../../state/session';
import { NoteBlock } from './NoteBlock';

// FR-076: the "My note" block saves, updates and clears the learner's note.

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

function mount(note: string | null, PUT: jest.Mock) {
  render(
    <ApiContext.Provider value={{ PUT } as unknown as ApiClient}>
      <AppThemeProvider>
        <NoteBlock itemKey="ja:kanji:水" note={note} />
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
  return screen.getByRole('textbox', { name: 'My note' });
}

describe('NoteBlock', () => {
  it('shows the saved note and saves an edit', async () => {
    const PUT = jest.fn(() => Promise.resolve({ note: 'river' }));
    const box = mount('drops', PUT);
    expect(box).toHaveProperty('value', 'drops');
    fireEvent.change(box, { target: { value: ' river ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }));
    await screen.findByText('Note saved.');
    expect(PUT).toHaveBeenCalledWith('/api/v1/items/{key}/note', {
      params: { path: { key: 'ja:kanji:水' } },
      body: { body: ' river ' },
    });
    // The box shows the note as the server stored it (trimmed).
    expect(box).toHaveProperty('value', 'river');
  });

  it('clears the note when saved blank', async () => {
    const box = mount(
      'drops',
      jest.fn(() => Promise.resolve({ note: null })),
    );
    fireEvent.change(box, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }));
    await screen.findByText('Note cleared.');
    expect(box).toHaveProperty('value', '');
  });

  it('says when saving fails and keeps the text', async () => {
    const box = mount(
      null,
      jest.fn(() => Promise.reject(new Error('offline'))),
    );
    fireEvent.change(box, { target: { value: 'kept' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }));
    await screen.findByText('Cannot reach the server. Check your connection and try again.');
    expect(box).toHaveProperty('value', 'kept');
  });

  it('drops a stale "saved" once the text changes again', async () => {
    const box = mount(
      null,
      jest.fn(() => Promise.resolve({ note: 'a' })),
    );
    fireEvent.change(box, { target: { value: 'a' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }));
    await screen.findByText('Note saved.');
    fireEvent.change(box, { target: { value: 'ab' } });
    expect(screen.queryByText('Note saved.')).toBeNull();
  });
});
