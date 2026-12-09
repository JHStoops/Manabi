import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const require = createRequire(import.meta.url);
const { stampServiceWorker } = require('./scripts/serviceWorkerBuild.cjs') as {
  stampServiceWorker: (dist: string) => string;
};

/** IF-02, #362: gives each build's sw.js its own id, so a deploy installs a new worker. */
function serviceWorkerBuildId(): Plugin {
  let outDir = '';
  return {
    name: 'manabi-sw-build-id',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      stampServiceWorker(outDir);
    },
  };
}

export default defineConfig({
  plugins: [react({ jsxImportSource: '@emotion/react' }), serviceWorkerBuildId()],
  server: {
    port: 5173,
    proxy: {
      // Keep the browser's Host (the string shorthand rewrites it), so the API's non-production
      // origin check accepts Origin http://localhost:5173 (#184).
      '/api': { target: 'http://localhost:3000', changeOrigin: false },
    },
  },
});
