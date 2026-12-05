import { cleanup, render, screen } from '@testing-library/react';
import type { ApiClient } from '@manabi/api-client';
import type { DatasetList } from '@manabi/core';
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

function mount(found: DatasetList) {
  const api = { GET: () => Promise.resolve(found) } as unknown as ApiClient;
  render(
    <AppThemeProvider>
      <ApiContext.Provider value={api}>
        <AboutPage />
      </ApiContext.Provider>
    </AppThemeProvider>,
  );
}

it('lists every dataset with its version and licence, then Hanzi Writer and Kokoro', async () => {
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
});

it('says when nothing has been imported', async () => {
  mount({ datasets: [] });
  await screen.findByText('No datasets imported yet.');
});
