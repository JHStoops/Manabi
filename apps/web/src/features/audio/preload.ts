import { useEffect, useRef } from 'react';
import { clipUrl } from './speech';
import type { ClipOwner } from './speech';

/**
 * FR-139 (#454): fetches the clips a learner may play next, so they are generated before they are
 * asked for (a new clip takes about half a second or more) and the browser has them. One at a
 * time, in order, each once per page: the engine stays free for a clip the learner presses now.
 * A clip that fails is left for its button to handle; an engine that is down stops the fetching.
 */
export function usePreloadedClips(owners: readonly ClipOwner[]): void {
  const queue = useRef<string[]>([]);
  const asked = useRef(new Set<string>());
  const state = useRef<'idle' | 'busy' | 'stopped'>('idle');
  const urls = owners.map(clipUrl).join('\n');

  useEffect(() => {
    if (state.current === 'stopped') return;
    // What is up next now goes before what is still waiting from an earlier step.
    const fresh = urls.split('\n').filter((url) => url && !asked.current.has(url));
    queue.current = [...new Set([...fresh, ...queue.current])];
    if (state.current === 'busy') return;
    const run = async () => {
      state.current = 'busy';
      try {
        for (let url = queue.current.shift(); url; url = queue.current.shift()) {
          asked.current.add(url);
          const response = await fetch(url);
          if (response.status >= 500) throw new Error(String(response.status));
          // Read to the end, so the browser caches it.
          if (response.ok) await response.arrayBuffer();
        }
        state.current = 'idle';
      } catch {
        // NFR-23: no engine or no network; buttons use the device voice.
        state.current = 'stopped';
      }
    };
    void run();
  }, [urls]);

  // Leaving the page drops what is still waiting.
  useEffect(
    () => () => {
      queue.current = [];
    },
    [],
  );
}
