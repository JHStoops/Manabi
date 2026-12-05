import { cleanup, render, screen } from '@testing-library/react';
import type { SentenceCredit as Credit } from '@manabi/core';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { SentenceCredit } from './SentenceCredit';

// FR-239, DR-11 (#81): the credit with and without an owner, and for an edited side.

beforeAll(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const part = (sourceId: string, owner: string | null) => ({
  sourceId,
  owner,
  url: `https://tatoeba.org/sentences/show/${sourceId}`,
  licence: 'CC BY 2.0 FR',
  datasetVersion: '2026-11-09',
});
const credit = (edits: Partial<Credit> = {}): Credit => ({
  source: 'tatoeba',
  attribution: { sentence: part('4704', 'yuki'), translation: part('5012', null) },
  edited: false,
  translationEdited: false,
  ...edits,
});

function show(c: Credit | null, side: 'sentence' | 'translation') {
  return render(
    <AppThemeProvider>
      <SentenceCredit credit={c} side={side} />
    </AppThemeProvider>,
  );
}

it('credits the owner, linked to the source sentence', () => {
  show(credit(), 'sentence');
  const link = screen.getByRole('link', { name: 'Tatoeba #4704 by yuki (CC BY 2.0 FR)' });
  expect(link.getAttribute('href')).toBe('https://tatoeba.org/sentences/show/4704');
  expect(screen.queryByText(/edited/)).toBeNull();
});

it('credits the contributors when the translation has no owner', () => {
  show(credit(), 'translation');
  const link = screen.getByRole('link', {
    name: 'Tatoeba #5012 by Tatoeba contributors (CC BY 2.0 FR)',
  });
  expect(link.getAttribute('href')).toBe('https://tatoeba.org/sentences/show/5012');
});

it('marks only the side Manabi edited', () => {
  show(credit({ translationEdited: true }), 'translation');
  screen.getByText(/edited by Manabi/);
  cleanup();
  show(credit({ translationEdited: true }), 'sentence');
  expect(screen.queryByText(/edited by Manabi/)).toBeNull();
});

it('shows nothing for an authored sentence', () => {
  const { container } = show(null, 'sentence');
  expect(container.innerHTML).toBe('');
});
