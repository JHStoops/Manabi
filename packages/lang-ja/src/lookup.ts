import type { Tile } from '@manabi/core';

// FR-093 (#76): which words and phrases a run of tiles may be, for tap-to-define.

/** Japanese script: kana or kanji (including the iteration mark 々 and the long vowel ー). */
const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}々ー]/u;

/** shortcut: phrases of up to 6 tiles; longer set expressions are found word by word. */
export const MAX_PHRASE_TILES = 6;

/**
 * DR-02: words are keyed `ja:word:<written>:<reading>`. A run (a phrase such as お願いします) is
 * looked up by its surfaces and readings joined, exactly. One tile is looked up by its base form
 * (食べ → 食べる): exactly with its reading when it is not inflected, then by the written form
 * alone (a prefix ending in `:`), for katakana words (keyed by their katakana reading) and
 * inflected tiles.
 */
export function lookupKeys(tiles: readonly Tile[]): string[] {
  if (tiles.length === 0 || !tiles.every((t) => JAPANESE.test(t.surface))) return [];
  const [only] = tiles;
  const written = tiles.length === 1 ? only!.base : tiles.map((t) => t.surface).join('');
  const prefix = `ja:word:${written}:`;
  const exact = `${prefix}${tiles.map((t) => t.reading).join('')}`;
  if (tiles.length > 1) return [exact];
  return only!.base === only!.surface ? [exact, prefix] : [prefix];
}

/** Left to right, the longest known run of 2 or more tiles starting at each tile. */
export function phrases(
  tiles: readonly Tile[],
  known: (key: string) => boolean,
): { start: number; end: number }[] {
  const found: { start: number; end: number }[] = [];
  for (let start = 0; start < tiles.length;) {
    let end = Math.min(tiles.length, start + MAX_PHRASE_TILES);
    while (end >= start + 2 && !lookupKeys(tiles.slice(start, end)).some(known)) end--;
    if (end >= start + 2) {
      found.push({ start, end });
      start = end;
    } else start++;
  }
  return found;
}
