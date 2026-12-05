import { expect, test as base } from '@playwright/test';

/**
 * NFR-60, SDD section 11 (Privacy): every spec imports `test` from here, so each end-to-end flow
 * fails if the browser requests anything from a host other than the app's own origin.
 */
export const test = base.extend<{ sameOriginOnly: void }>({
  sameOriginOnly: [
    async ({ context, baseURL }, use) => {
      const foreign: string[] = [];
      context.on('request', (request) => {
        const url = new URL(request.url());
        // Host, not origin, so a same-host WebSocket (ws: vs http:) still counts as our own.
        const own = url.host === new URL(baseURL!).host;
        if (/^(http|ws)s?:$/.test(url.protocol) && !own) foreign.push(url.href);
      });
      await use();
      expect(foreign, 'requests to other hosts').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
