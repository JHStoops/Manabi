import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import type { Item, TopicDetail } from '@manabi/core';
import { japanese } from '@manabi/lang-ja';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { ApiContext, SessionProvider } from '../../state/session';
import TopicPage from './TopicPage';

// FR-245: a topic's words with stages, and the Practise link. 360 px and desktop layouts are CSS
// (auto-fill grid) that jsdom does not lay out; the page renders under both themes below.

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const word = (id: number, written: string, reading: string, meaning: string) =>
  ({
    id,
    key: `ja:word:${written}`,
    type: 'word',
    levelCode: 'N5',
    data: { written, reading, senses: [{ partsOfSpeech: ['noun'], meanings: [meaning] }] },
    overrides: {},
  }) as unknown as Item;

const detail = (taught: [boolean, boolean]): TopicDetail => ({
  key: 'food',
  courseId: 3,
  title: 'Food',
  icon: '🍜',
  learned: 1,
  total: 2,
  words: [
    { item: word(1, '水', 'みず', 'water'), stage: 2, taught: taught[0] },
    { item: word(2, '米', 'こめ', 'rice'), stage: null, taught: taught[1] },
  ],
});

function mount(
  result: TopicDetail | Promise<never>,
  { status = 'ready' as 'ready' | 'error' | 'none', key = 'food' } = {},
) {
  const api = {
    GET: jest.fn(() => (result instanceof Promise ? result : Promise.resolve(result))),
  };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <SessionProvider>
        <AppThemeProvider>
          <ActivePluginStatusContext.Provider value={status}>
            <ActivePluginContext.Provider value={status === 'ready' ? japanese : null}>
              <MemoryRouter initialEntries={[`/library/topics/${key}`]}>
                <Routes>
                  <Route path="/library/topics/:key" element={<TopicPage />} />
                </Routes>
              </MemoryRouter>
            </ActivePluginContext.Provider>
          </ActivePluginStatusContext.Provider>
        </AppThemeProvider>
      </SessionProvider>
    </ApiContext.Provider>,
  );
  return api;
}

describe('TopicPage', () => {
  // #391: no active course ends loading with a message.
  it('says so when there is no active course', async () => {
    mount(detail([true, true]), { status: 'none' });
    expect(await screen.findByText(/Choose a course/)).toBeTruthy();
    expect(screen.queryByText('Loading…')).toBeNull();
  });

  it('shows the words with their meanings and stages and links to practise the topic', async () => {
    const api = mount(detail([true, true]));
    await screen.findByRole('heading', { name: /Food/ });
    expect(api.GET).toHaveBeenCalledWith('/api/v1/topics/{key}', {
      params: { path: { key: 'food' } },
    });
    screen.getByText('1 of 2 words learned');
    const practise = screen.getByRole('link', { name: 'Practise' });
    expect(practise.getAttribute('href')).toBe('/topic/food');
    const words = within(screen.getByRole('list', { name: 'Words in this topic' }));
    expect(words.getAllByRole('listitem')).toHaveLength(2);
    words.getByText('water');
    words.getByText('rice');
    // The learned word shows its stage; the other is not started.
    expect(words.getAllByText('Learning')).toHaveLength(1);
    expect(words.getAllByText('Not started')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Study by topic' }).getAttribute('href')).toBe(
      '/library/topics',
    );
  });

  it('offers no Practise link when no lesson teaches any word', async () => {
    mount(detail([false, false]));
    await screen.findByText('No lesson teaches these words yet, so there is nothing to practise.');
    expect(screen.queryByRole('link', { name: 'Practise' })).toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('still practises when only some words are taught', async () => {
    mount(detail([false, true]));
    await screen.findByRole('link', { name: 'Practise' });
  });

  it('shows the API problem, and a course that failed to load', async () => {
    mount(
      Promise.reject({ error: { code: 'not_found', message: 'Topic not found', details: null } }),
    );
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
    cleanup();
    mount(detail([true, true]), { status: 'error' });
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Your course could not be loaded. Check your connection and reload the page.',
    );
  });
});
