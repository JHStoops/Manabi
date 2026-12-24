import { act, cleanup, render, screen } from '@testing-library/react';
import { ApiRequestError } from '@manabi/api-client';
import type { ApiClient } from '@manabi/api-client';
import '../i18n';
import { ApiContext } from '../state/session';
import { useLoaded } from './useLoaded';

afterEach(cleanup);

/** Answers by address, given by the test in any order. */
const answers = new Map<string, { ok: (v: string) => void; fail: (e: unknown) => void }>();
const api = {
  GET: (path: string) =>
    new Promise((ok, fail) => {
      answers.set(path, { ok, fail });
    }),
} as unknown as ApiClient;

function Page({ id }: { id: string | null }) {
  const { data, problem } = useLoaded(
    (client) =>
      id === null ? null : (client as unknown as { GET(p: string): Promise<string> }).GET(id),
    [id],
  );
  return <p>{problem ?? data ?? 'loading'}</p>;
}
const page = (id: string | null) => (
  <ApiContext.Provider value={api}>
    <Page id={id} />
  </ApiContext.Provider>
);
const settle = (act_: () => void) => act(async () => act_());

describe('useLoaded', () => {
  it('drops an answer that comes after the page moved on (#378)', async () => {
    const { rerender } = render(page('a'));
    rerender(page('b'));
    await settle(() => answers.get('b')!.ok('second'));
    await settle(() => answers.get('a')!.ok('first'));
    expect(screen.getByText('second')).toBeTruthy();
  });

  it('drops a late failure too, and clears the old data while the new loads', async () => {
    const { rerender } = render(page('a'));
    await settle(() => answers.get('a')!.ok('first'));
    rerender(page('b'));
    expect(screen.getByText('loading')).toBeTruthy();
    rerender(page('c'));
    await settle(() => answers.get('b')!.fail(new Error('late')));
    expect(screen.getByText('loading')).toBeTruthy();
  });

  it('says what went wrong, and loads nothing for null', async () => {
    const { rerender } = render(page('a'));
    await settle(() => answers.get('a')!.fail(new ApiRequestError(409, 'conflict', 'In use')));
    expect(screen.getByText('In use')).toBeTruthy();
    rerender(page(null));
    expect(screen.getByText('loading')).toBeTruthy();
  });
});
