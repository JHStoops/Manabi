// NFR-04: writes a .br and a .gz next to each built text file, so the API serves it compressed at
// the highest level without compressing anything itself (Nginx Proxy Manager compresses only HTML by
// default). Fonts are compressed already, and sw.js is stamped after this may run. The
// vite.config.mts plugin runs it.
const { existsSync, readdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { brotliCompressSync, constants, gzipSync } = require('node:zlib');

const TEXT = /\.(js|css|svg|json|html)$/;
/** Below this a file fits in one packet either way. */
const MIN_BYTES = 1024;

function precompress(dist) {
  const assets = join(dist, 'assets');
  const names = existsSync(assets) ? readdirSync(assets, { recursive: true }).map(String) : [];
  const files = [join(dist, 'index.html'), ...names.map((name) => join(assets, name))];
  let count = 0;
  for (const file of files.filter((f) => TEXT.test(f))) {
    const source = readFileSync(file);
    if (source.length < MIN_BYTES) continue;
    const params = {
      [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
      [constants.BROTLI_PARAM_SIZE_HINT]: source.length,
    };
    writeFileSync(`${file}.br`, brotliCompressSync(source, { params }));
    writeFileSync(`${file}.gz`, gzipSync(source, { level: 9 }));
    count++;
  }
  return count;
}

module.exports = { precompress };
