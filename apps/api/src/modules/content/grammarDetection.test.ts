import { join } from 'node:path';
import type { GrammarPointPatterns } from '@manabi/core';
import { segmentSentence } from '@manabi/importers';
import { spanish } from '@manabi/lang-es';
import { russian } from '@manabi/lang-ru';
import { readPack } from './packFiles';

// FR-236, #540: a sentence with a grammar point above the level of its words is a challenge sentence
// and stays out of normal lessons. A pattern as loose as "a verb in the preterite" on a B2 page
// therefore takes the everyday sentences away from beginners.
const ADVANCED = ['B2', 'C1', 'C2'];
/** The largest share of the pack's own sentences that one advanced point may be found in. */
const MAX_SHARE = 0.02;

// The pack is large: reading it takes some seconds.
jest.setTimeout(120_000);

describe.each([
  ['es-en', spanish],
  ['ru-en', russian],
])('the %s pack', (course, plugin) => {
  let pack: Awaited<ReturnType<typeof readPack>>;
  beforeAll(async () => {
    pack = await readPack(join(__dirname, '../../../../..', 'content', course));
  });

  test('no advanced grammar point is found all over the everyday sentences', async () => {
    const points = pack.items.flatMap(({ key, level, data }) => {
      const { detection } = (data ?? {}) as Partial<GrammarPointPatterns>;
      return detection && ADVANCED.includes(level ?? '') ? [{ key, detection }] : [];
    });
    expect(points.length).toBeGreaterThan(100);
    const found = new Map<string, number>();
    for (const { text } of pack.sentences) {
      for (const key of (await segmentSentence(plugin, text, points)).grammar) {
        found.set(key, (found.get(key) ?? 0) + 1);
      }
    }
    const max = pack.sentences.length * MAX_SHARE;
    expect([...found].filter(([, count]) => count > max)).toEqual([]);
  });

  test('every sentence of the pack links a word of the course', () => {
    const unlinked = pack.sentences.filter((s) => !s.tiles.some((t) => t.item));
    expect(unlinked.map((s) => s.text)).toEqual([]);
  });
});
