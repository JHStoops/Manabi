import { act, renderHook, waitFor } from '@testing-library/react';
import { usePreloadedClips } from './preload';
import type { ClipOwner } from './speech';

// FR-139 (#454).
describe('usePreloadedClips', () => {
  const item = (id: number): ClipOwner => ({ type: 'item', id });
  const url = (id: number) => `/api/v1/media/audio/item/${id}`;
  const realFetch = globalThis.fetch;
  let answers: ((status: number) => void)[];
  let fetch: jest.Mock;

  beforeEach(() => {
    answers = [];
    fetch = jest.fn(
      () =>
        new Promise((resolve) =>
          answers.push((status) =>
            resolve({
              status,
              ok: status < 400,
              arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
            }),
          ),
        ),
    );
    Object.assign(globalThis, { fetch });
  });
  afterEach(() => void Object.assign(globalThis, { fetch: realFetch }));

  const asked = () => fetch.mock.calls.map(([u]: string[]) => u);
  const answer = (status = 200) => act(async () => answers.at(-1)!(status));
  const show = (...ids: number[]) =>
    renderHook(({ owners }) => usePreloadedClips(owners), {
      initialProps: { owners: ids.map(item) },
    });

  it('fetches one clip at a time, each once, what is up next first', async () => {
    const { rerender } = show(1, 2, 3);
    expect(asked()).toEqual([url(1)]);
    // A step on: 4 is up next now, and 2 still waits.
    rerender({ owners: [item(4), item(1)] });
    expect(asked()).toEqual([url(1)]);
    await answer();
    await waitFor(() => expect(asked()).toEqual([url(1), url(4)]));
    await answer(404); // Nothing to say for one item is not a broken engine.
    await waitFor(() => expect(asked()).toEqual([url(1), url(4), url(2)]));
    await answer();
    await waitFor(() => expect(asked()).toHaveLength(4));
    await answer();
    rerender({ owners: [item(3)] });
    expect(asked()).toEqual([url(1), url(4), url(2), url(3)]);
  });

  it('stops when the engine is down (NFR-23)', async () => {
    const { rerender } = show(1, 2);
    await answer(503);
    rerender({ owners: [item(5)] });
    expect(asked()).toEqual([url(1)]);
  });

  it('stops after the page is left', async () => {
    const { unmount } = show(1, 2);
    unmount();
    await answer();
    expect(asked()).toEqual([url(1)]);
  });
});
