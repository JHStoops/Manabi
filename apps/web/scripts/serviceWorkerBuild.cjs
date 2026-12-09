// IF-02, #362: browsers reinstall a service worker only when its file changes, so each build
// stamps an id into dist/sw.js. The id hashes index.html and the built asset names (Vite puts a
// content hash in each), so a build that changes any served file gets a new worker and a new
// shell cache, and the same sources rebuilt keep theirs. The vite.config.mts plugin runs it.
const { createHash } = require('node:crypto');
const { existsSync, readdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const PLACEHOLDER = '__BUILD_ID__';

function buildId(dist) {
  const hash = createHash('sha256').update(readFileSync(join(dist, 'index.html')));
  const assets = join(dist, 'assets');
  const names = existsSync(assets) ? readdirSync(assets, { recursive: true }).map(String) : [];
  for (const name of names.sort()) hash.update(`\0${name}`);
  return hash.digest('hex').slice(0, 16);
}

/**
 * Writes dist/sw.js from `template` (public/sw.js, with the placeholder) and the build's id.
 * Reading the template, not dist/sw.js, lets a watch rebuild stamp again.
 */
function stampServiceWorker(dist, template) {
  const source = readFileSync(template, 'utf8');
  if (!source.includes(PLACEHOLDER)) throw new Error(`${template} has no ${PLACEHOLDER} to stamp`);
  const id = buildId(dist);
  writeFileSync(join(dist, 'sw.js'), source.replaceAll(PLACEHOLDER, id));
  return id;
}

module.exports = { buildId, stampServiceWorker, PLACEHOLDER };
