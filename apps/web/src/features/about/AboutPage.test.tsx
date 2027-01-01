import { cleanup, render, screen, within } from '@testing-library/react';
import type { ApiClient } from '@manabi/api-client';
import type { DatasetList, StorySummary } from '@manabi/core';
import '../../i18n';
import { ApiContext } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import AboutPage from './AboutPage';

// FR-230, NFR-62 (#81): every dataset, the Hanzi Writer licence notice and the Kokoro credit.

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const dataset = (importer: string, attribution: string, licence: string) => ({
  importer,
  datasetVersion: `${importer}-v1`,
  licence,
  attribution,
  importedAt: '2026-11-20T00:00:00.000Z',
});

const story = (title: string, credit: StorySummary['credit']) =>
  ({ key: `ja-en:story:${title}`, title, credit }) as unknown as StorySummary;

function mount(found: DatasetList, stories: StorySummary[] | Promise<never> = []) {
  const api = {
    GET: (path: string) =>
      path === '/api/v1/stories'
        ? Array.isArray(stories)
          ? Promise.resolve({ stories })
          : stories
        : Promise.resolve(found),
  } as unknown as ApiClient;
  render(
    <AppThemeProvider>
      <ApiContext.Provider value={api}>
        <AboutPage />
      </ApiContext.Provider>
    </AppThemeProvider>,
  );
}

it('lists every dataset with its version and licence, then Hanzi Writer, Kokoro and Silero', async () => {
  mount({
    datasets: [
      dataset('jmdict', 'JMdict, EDRDG', 'CC BY-SA 4.0'),
      dataset('kanjidic2', 'KANJIDIC2, EDRDG', 'CC BY-SA 4.0'),
      dataset('kanjivg', 'KanjiVG, Ulrich Apel and contributors', 'CC BY-SA 3.0'),
      dataset('level-lists', 'JLPT Resources by Jonathan Waller', 'CC BY'),
      dataset('tatoeba', 'Tatoeba contributors', 'CC BY 2.0 FR'),
    ],
  });
  await screen.findByText('JMdict, EDRDG, version jmdict-v1, CC BY-SA 4.0');
  screen.getByText('KANJIDIC2, EDRDG, version kanjidic2-v1, CC BY-SA 4.0');
  screen.getByText('KanjiVG, Ulrich Apel and contributors, version kanjivg-v1, CC BY-SA 3.0');
  screen.getByText('JLPT Resources by Jonathan Waller, version level-lists-v1, CC BY');
  screen.getByText('Tatoeba contributors, version tatoeba-v1, CC BY 2.0 FR');
  screen.getByText(/Copyright \(c\) 2014 David Chanin/);
  screen.getByText(/Hanzi Writer by David Chanin, under the MIT licence/);
  screen.getByText(/Kokoro-82M voice model by hexgrad/);
  screen.getByText(
    /Russian letter stroke paths are derived from Andika, Copyright SIL International/,
  );
  screen.getByText(
    /Russian cursive letter stroke paths are derived from Bad Script, Copyright 2011 The Bad Script Project Authors/,
  );
  expect(screen.getAllByRole('link', { name: 'https://openfontlicense.org' })).toHaveLength(2);
  screen.getByText(/Silero text-to-speech models by the Silero team, under the CC BY-NC 4.0/);
});

it('says when nothing has been imported', async () => {
  mount({ datasets: [] });
  await screen.findByText('No datasets imported yet.');
});

// FR-253, FR-230: each story's source and licence, with its link when it has one.
describe('story credits', () => {
  it('lists each story with its source, licence and link', async () => {
    mount({ datasets: [] }, [
      story('Water', { source: 'Manabi', licence: 'CC0', url: 'https://example.com/water' }),
      story('Tea', { source: 'A. Writer', licence: 'CC BY 4.0' }),
    ]);
    const section = within(await screen.findByRole('region', { name: 'Stories' }));
    section.getByText(/^Water: Manabi, CC0/);
    section.getByText('Tea: A. Writer, CC BY 4.0');
    expect(section.getAllByRole('listitem')).toHaveLength(2);
    expect(
      section.getByRole('link', { name: 'https://example.com/water' }).getAttribute('href'),
    ).toBe('https://example.com/water');
    expect(section.getAllByRole('link')).toHaveLength(1);
  });

  it('leaves the section out when there are no stories or the list fails', async () => {
    mount({ datasets: [] });
    await screen.findByText('No datasets imported yet.');
    expect(screen.queryByRole('region', { name: 'Stories' })).toBeNull();
    cleanup();
    mount({ datasets: [] }, Promise.reject(new Error('down')));
    await screen.findByText('No datasets imported yet.');
    expect(screen.queryByRole('region', { name: 'Stories' })).toBeNull();
    screen.getByText(/Hanzi Writer by David Chanin/);
  });
});
