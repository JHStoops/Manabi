import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

function show(c: Credit | null) {
  return render(
    <AppThemeProvider>
      <SentenceCredit credit={c} />
    </AppThemeProvider>,
  );
}

const open = () => fireEvent.click(screen.getByRole('button', { name: 'Sentence credits' }));

it('hides the credits behind an info button until it is pressed', () => {
  show(credit());
  const button = screen.getByRole('button', { name: 'Sentence credits' });
  expect(button.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByRole('link')).toBeNull();
  open();
  expect(button.getAttribute('aria-expanded')).toBe('true');
  open();
  expect(screen.queryByRole('link')).toBeNull();
});

it('credits both sides with the source and licence links', () => {
  show(credit());
  open();
  const byName = (name: string) => screen.getByRole('link', { name }).getAttribute('href');
  expect(byName('Tatoeba #4704 by yuki')).toBe('https://tatoeba.org/sentences/show/4704');
  expect(byName('Tatoeba #5012 by Tatoeba contributors')).toBe(
    'https://tatoeba.org/sentences/show/5012',
  );
  expect(screen.getAllByRole('link', { name: 'CC BY 2.0 FR' })[0]?.getAttribute('href')).toBe(
    'https://creativecommons.org/licenses/by/2.0/fr',
  );
  expect(screen.queryByText(/edited/)).toBeNull();
});

it('marks only the side Manabi edited', () => {
  show(credit({ translationEdited: true }));
  open();
  expect(screen.getAllByText(/edited by Manabi/)).toHaveLength(1);
  expect(screen.getByText('Translation:').parentElement?.textContent).toMatch(/edited by Manabi/);
});

it('maps Creative Commons names to their pages and leaves others as text', () => {
  const licence = (name: string) => ({
    ...credit(),
    attribution: { sentence: { ...part('1', null), licence: name }, translation: part('2', 'a') },
  });
  show(licence('CC BY-SA 4.0'));
  open();
  expect(screen.getAllByRole('link', { name: 'CC BY-SA 4.0' })[0]?.getAttribute('href')).toBe(
    'https://creativecommons.org/licenses/by-sa/4.0/',
  );
  cleanup();
  show(licence('CC0 1.0'));
  open();
  expect(screen.getByRole('link', { name: 'CC0 1.0' }).getAttribute('href')).toBe(
    'https://creativecommons.org/publicdomain/zero/1.0/',
  );
  cleanup();
  show(licence('Own licence'));
  open();
  expect(screen.queryByRole('link', { name: 'Own licence' })).toBeNull();
  expect(screen.getByText('Sentence:').parentElement?.textContent).toMatch(/\(Own licence\)/);
});

it('closes on Escape with focus back on the button, and on an outside click', () => {
  show(credit());
  open();
  fireEvent.keyDown(screen.getAllByRole('link')[0] as HTMLElement, { key: 'Escape' });
  expect(screen.queryByRole('link')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Sentence credits' }));
  fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape' });
  open();
  fireEvent.mouseDown(document.body);
  expect(screen.queryByRole('link')).toBeNull();
});

it('shows nothing for an authored sentence', () => {
  const { container } = show(null);
  expect(container.innerHTML).toBe('');
});
