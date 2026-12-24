import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const require = createRequire(import.meta.url);
const { stampServiceWorker } = require('./scripts/serviceWorkerBuild.cjs') as {
  stampServiceWorker: (dist: string, template: string) => string;
};
const { precompress } = require('./scripts/precompress.cjs') as {
  precompress: (dist: string) => number;
};

/**
 * IF-02, #362: gives each build's sw.js its own id, so a deploy installs a new worker, and
 * NFR-04: compresses the built files. It runs in
 * writeBundle, which a failed build never reaches, so a compile error is never hidden behind a
 * stamping error; a missing placeholder still fails a build that worked.
 */
function afterBuild(): Plugin {
  let outDir = '';
  let template = '';
  return {
    name: 'manabi-after-build',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      template = resolve(config.publicDir, 'sw.js');
    },
    writeBundle() {
      // Stamped first: the id hashes the names of the built files, not of their compressed copies.
      stampServiceWorker(outDir, template);
      precompress(outDir);
    },
  };
}

export default defineConfig({
  plugins: [react({ jsxImportSource: '@emotion/react' }), afterBuild()],
  server: {
    port: 5173,
    proxy: {
      // Keep the browser's Host (the string shorthand rewrites it), so the API's non-production
      // origin check accepts Origin http://localhost:5173 (#184).
      '/api': { target: 'http://localhost:3000', changeOrigin: false },
    },
  },
});
