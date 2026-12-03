import type { Tile } from '@manabi/core';

// FR-093 (#76): which words and phrases a run of tiles may be, for tap-to-define.

/** Japanese script: kana or kanji (including the iteration mark 々 and the long vowel ー). */
const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}々ー]/u;

/** shortcut: phrases of up to 6 tiles; longer set expressions are found word by word. */
export const MAX_PHRASE_TILES = 6;

/**
 * DR-02: words are keyed `ja:word:<written>:<reading>`. One tile is looked up by its base form
 * (食べ → 食べる), with its reading when it is not inflected; a run (a phrase such as
 * お願いします) by its surfaces and readings joined. The written form alone comes last, as a
 * prefix, for katakana words (keyed by their katakana reading) and inflected tiles.
 */
export function lookupKeys(tiles: readonly Tile[]): string[] {
  if (tiles.length === 0 || !tiles.every((t) => JAPANESE.test(t.surface))) return [];
  const [only] = tiles;
  const written = tiles.length === 1 ? only!.base : tiles.map((t) => t.surface).join('');
  const prefix = `ja:word:${written}:`;
  if (tiles.length === 1 && only!.base !== only!.surface) return [prefix];
  return [`${prefix}${tiles.map((t) => t.reading).join('')}`, prefix];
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
