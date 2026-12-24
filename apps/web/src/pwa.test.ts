import { existsSync, mkdtempSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
const { initialGzipBytes, LIMIT } = jest.requireActual('../scripts/checkBundleSize.cjs');

function dist(entryBytes: number) {
  const dir = mkdtempSync(join(tmpdir(), 'dist-'));
  mkdirSync(join(dir, 'assets'));
  // Random bytes do not compress, so the gzip size is about the byte count.
  writeFileSync(join(dir, 'assets/index.js'), randomBytes(entryBytes));
  writeFileSync(join(dir, 'assets/lazy.js'), randomBytes(500_000));
  writeFileSync(
    join(dir, 'index.html'),
    '<script type="module" crossorigin src="/assets/index.js"></script>',
  );
  return dir;
}

describe('initial JS budget (NFR-04)', () => {
  it('counts only the files index.html loads and passes under 250 kB gzip', () => {
    const { total, count } = initialGzipBytes(dist(100_000));
    expect(count).toBe(1);
    expect(total).toBeLessThan(LIMIT);
  });

  it('exceeds the limit for an oversized entry chunk', () => {
    expect(initialGzipBytes(dist(260_000)).total).toBeGreaterThan(LIMIT);
  });
});

describe('precompressed files (NFR-04)', () => {
  const { precompress } = jest.requireActual('../scripts/precompress.cjs');

  it('writes a .br and a .gz of each text file over 1 kB, and of nothing else', () => {
    const dir = mkdtempSync(join(tmpdir(), 'dist-'));
    mkdirSync(join(dir, 'assets'));
    const script = 'export const a = 1;\n'.repeat(200);
    writeFileSync(join(dir, 'assets/index-abc.js'), script);
    writeFileSync(join(dir, 'assets/tiny-abc.js'), 'export {};');
    writeFileSync(join(dir, 'assets/font-abc.woff2'), randomBytes(5000));
    writeFileSync(join(dir, 'index.html'), '<p>x</p>'.repeat(200));
    expect(precompress(dir)).toBe(2);
    expect(readdirSync(join(dir, 'assets')).sort()).toEqual([
      'font-abc.woff2',
      'index-abc.js',
      'index-abc.js.br',
      'index-abc.js.gz',
      'tiny-abc.js',
    ]);
    const read = (name: string) => readFileSync(join(dir, name));
    expect(brotliDecompressSync(read('assets/index-abc.js.br')).toString()).toBe(script);
    expect(gunzipSync(read('assets/index-abc.js.gz')).toString()).toBe(script);
    expect(existsSync(join(dir, 'index.html.br'))).toBe(true);
  });
});

describe('web app manifest (IF-02)', () => {
  const manifest = JSON.parse(
    readFileSync(join(__dirname, '../public/manifest.webmanifest'), 'utf8'),
  );
  it('is installable: name, start_url, standalone display and 192/512 icons', () => {
    expect(manifest).toMatchObject({ name: 'Manabi', start_url: '/', display: 'standalone' });
    expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(['192x192', '512x512']);
  });
});

const { buildId, stampServiceWorker, PLACEHOLDER } = jest.requireActual(
  '../scripts/serviceWorkerBuild.cjs',
);

const TEMPLATE = join(__dirname, '../public/sw.js');

/** A dist folder with sw.js from public/ and the given built asset names. */
function built(assets: string[], html = '<script src="/assets/index.js"></script>') {
  const dir = mkdtempSync(join(tmpdir(), 'dist-'));
  mkdirSync(join(dir, 'assets'));
  for (const name of assets) writeFileSync(join(dir, 'assets', name), name);
  writeFileSync(join(dir, 'index.html'), html);
  writeFileSync(join(dir, 'sw.js'), readFileSync(join(__dirname, '../public/sw.js')));
  return dir;
}

/** Stand-ins for the service worker globals: caches, fetch and the worker's own events. */
interface FakeResponse {
  status: number;
  body: string;
  clone(): FakeResponse;
}
const response = (body: string, status = 200): FakeResponse => ({
  status,
  body,
  clone: () => response(body, status),
});
interface FakeRequest {
  url: string;
  method: string;
  destination: string;
  mode: string;
}
const ORIGIN = 'https://manabi.test';
const request = (path: string, init: Partial<FakeRequest> = {}): FakeRequest => ({
  url: `${ORIGIN}${path}`,
  method: 'GET',
  destination: '',
  mode: 'cors',
  ...init,
});
const urlOf = (r: FakeRequest | string) => new URL(typeof r === 'string' ? r : r.url, ORIGIN).href;

function worker(
  source: string,
  network: (url: string) => Promise<FakeResponse>,
  { cacheFull = false } = {},
) {
  // Each cache keeps insertion order, and put moves an entry to the end, as the Cache API does.
  const stores = new Map<string, Map<string, FakeResponse>>();
  const open = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    const put = (r: FakeRequest | string, res: FakeResponse) => {
      if (cacheFull) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      store.delete(urlOf(r));
      store.set(urlOf(r), res);
    };
    return {
      match: async (r: FakeRequest | string) => store.get(urlOf(r)),
      put: async (r: FakeRequest | string, res: FakeResponse) => put(r, res),
      add: async (r: string) => put(r, await network(urlOf(r))),
      keys: async () => [...store.keys()].map((url) => ({ url })),
      delete: async (r: { url: string }) => store.delete(r.url),
    };
  };
  const caches = {
    open: async (name: string) => open(name),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (r: string) => {
      for (const store of stores.values()) if (store.has(urlOf(r))) return store.get(urlOf(r));
      return undefined;
    },
  };
  const handlers: Record<string, (event: object) => void> = {};
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, handler: (event: object) => void) => {
      handlers[type] = handler;
    },
    skipWaiting: async () => undefined,
    clients: { claim: async () => undefined },
  };
  const fetch = (r: FakeRequest) => network(urlOf(r));
  const Response = { error: () => response('', 0) };
  new Function('self', 'caches', 'fetch', 'Response', source)(self, caches, fetch, Response);

  /** Runs a lifecycle event and waits for what it passed to waitUntil. */
  async function lifecycle(type: 'install' | 'activate') {
    let done: Promise<unknown> = Promise.resolve();
    handlers[type]!({ waitUntil: (p: Promise<unknown>) => (done = p) });
    await done;
  }
  /** The worker's answer to a request, or undefined when it leaves it to the browser. */
  function fetchEvent(r: FakeRequest): Promise<FakeResponse> | undefined {
    let answer: Promise<FakeResponse> | undefined;
    handlers.fetch!({ request: r, respondWith: (p: Promise<FakeResponse>) => (answer = p) });
    return answer;
  }
  return { stores, lifecycle, fetchEvent };
}

// #362, IF-02: each build installs a new worker, and its activate drops older builds' caches.
describe('service worker build id', () => {
  it('stamps an id that changes when the built files change and stays for the same build', () => {
    const one = built(['index-aaa.js', 'ui-bbb.js']);
    const same = built(['ui-bbb.js', 'index-aaa.js']);
    const changed = built(['index-ccc.js', 'ui-bbb.js']);
    const html = built(['index-aaa.js', 'ui-bbb.js'], '<title>new</title>');
    expect(buildId(one)).toBe(buildId(same));
    expect(buildId(changed)).not.toBe(buildId(one));
    expect(buildId(html)).not.toBe(buildId(one));

    const id = stampServiceWorker(one, TEMPLATE);
    const stamped = readFileSync(join(one, 'sw.js'), 'utf8');
    expect(stamped).not.toContain(PLACEHOLDER);
    expect(stamped).toContain(`const BUILD = '${id}';`);
    stampServiceWorker(changed, TEMPLATE);
    expect(readFileSync(join(changed, 'sw.js'), 'utf8')).not.toBe(stamped);
    // A watch rebuild stamps again from the template, over the already stamped file.
    expect(stampServiceWorker(one, TEMPLATE)).toBe(id);
    expect(readFileSync(join(one, 'sw.js'), 'utf8')).toBe(stamped);
    // A template without the placeholder fails the build instead of shipping a worker that
    // never updates.
    expect(() => stampServiceWorker(one, join(one, 'sw.js'))).toThrow(PLACEHOLDER);
  });

  it("caches a fresh shell on install and deletes older builds' caches on activate", async () => {
    const dist = built(['index-new.js']);
    const id = stampServiceWorker(dist, TEMPLATE);
    const sw = worker(readFileSync(join(dist, 'sw.js'), 'utf8'), async (url) =>
      response(`network ${url}`),
    );
    // What earlier builds' workers left behind.
    sw.stores.set('shell-v1', new Map([[`${ORIGIN}/`, response('old shell')]]));
    sw.stores.set('shell-0123456789abcdef', new Map([[`${ORIGIN}/assets/old.js`, response('')]]));
    sw.stores.set('audio-v1', new Map([[`${ORIGIN}/a.mp3`, response('clip')]]));

    await sw.lifecycle('install');
    await sw.lifecycle('activate');
    expect([...sw.stores.keys()].sort()).toEqual(['audio-v1', `shell-${id}`]);
    expect(sw.stores.get(`shell-${id}`)!.get(`${ORIGIN}/`)!.body).toBe(`network ${ORIGIN}/`);

    // This build's assets are cached in its own shell cache.
    await sw.fetchEvent(request('/assets/index-new.js'));
    expect([...sw.stores.get(`shell-${id}`)!.keys()]).toContain(`${ORIGIN}/assets/index-new.js`);
  });
});

// #370, FR-132: audio is network first, so a new recording plays at once; offline keeps working.
describe('service worker audio cache', () => {
  const source = readFileSync(join(__dirname, '../public/sw.js'), 'utf8');
  const clip = (path: string) => request(path, { destination: 'audio', mode: 'no-cors' });

  it('plays a changed clip on the next request and the cached one offline', async () => {
    let online = true;
    let version = 1;
    const sw = worker(source, async (url) => {
      if (!online) throw new TypeError('Failed to fetch');
      return response(`${url} v${version}`);
    });
    const path = '/api/v1/media/audio/item/42';
    expect((await sw.fetchEvent(clip(path)))!.body).toBe(`${ORIGIN}${path} v1`);
    version = 2; // an admin uploads a new recording
    expect((await sw.fetchEvent(clip(path)))!.body).toBe(`${ORIGIN}${path} v2`);
    online = false;
    expect((await sw.fetchEvent(clip(path)))!.body).toBe(`${ORIGIN}${path} v2`);
    // A clip never played fails offline as it would without the worker.
    await expect(sw.fetchEvent(clip('/api/v1/media/audio/item/7'))).rejects.toThrow(
      'Failed to fetch',
    );
  });

  it('plays the cached clip when the proxy answers 5xx for a stopped server', async () => {
    let status = 200;
    const sw = worker(source, async (url) => response(`${url} ${status}`, status));
    await sw.fetchEvent(clip('/clip/played'));
    for (status of [502, 503, 504, 500]) {
      expect((await sw.fetchEvent(clip('/clip/played')))!.body).toBe(`${ORIGIN}/clip/played 200`);
      // With nothing cached, the error response goes through.
      const fresh = await sw.fetchEvent(clip('/clip/new'));
      expect(fresh!.status).toBe(status);
    }
    // A 404 is the server's answer (the clip is gone), not a stale copy.
    status = 404;
    expect((await sw.fetchEvent(clip('/clip/played')))!.status).toBe(404);
  });

  it('keeps only successful full responses, at most the 50 most recently played', async () => {
    const statuses: Record<string, number> = { '/miss': 404, '/range': 206 };
    const sw = worker(source, async (url) => response(url, statuses[new URL(url).pathname] ?? 200));
    expect((await sw.fetchEvent(clip('/miss')))!.status).toBe(404);
    expect((await sw.fetchEvent(clip('/range')))!.status).toBe(206);
    expect(sw.stores.get('audio-v1')?.size ?? 0).toBe(0);

    for (let n = 0; n < 51; n++) await sw.fetchEvent(clip(`/clip/${n}`));
    await sw.fetchEvent(clip('/clip/1')); // played again: now the newest
    await sw.fetchEvent(clip('/clip/51'));
    const kept = [...sw.stores.get('audio-v1')!.keys()].map((url) => new URL(url).pathname);
    expect(kept).toHaveLength(50);
    expect(kept).not.toContain('/clip/0');
    expect(kept).not.toContain('/clip/2');
    expect(kept.slice(-2)).toEqual(['/clip/1', '/clip/51']);
  });

  it('still plays the clip when the cache cannot store it', async () => {
    const sw = worker(source, async () => response('clip'), { cacheFull: true });
    expect((await sw.fetchEvent(clip('/clip/full')))!.body).toBe('clip');
  });
});
