import type { LibraryFields, Tile } from '@manabi/core';
import { findPhrases } from '@manabi/core';
import { normalizeSpanish, withoutAccents } from './answer';
import { itemSchemas } from './itemSchemas';

/** DR-02: a phrase such as "a través de" is one word item; keys have no spaces. */
export const wordKey = ({ written }: { written: string }): string =>
  `es:word:${written.replace(/ /g, '_')}`;

/**
 * FR-093: a tile by its base form, then as written; several by their surfaces joined, then with
 * the first one's base form (echo de menos → echar de menos).
 */
export function lookupKeys(tiles: readonly Tile[]): string[] {
  if (tiles.length === 0 || !tiles.every((t) => /\p{L}/u.test(t.surface))) return [];
  const surfaces = tiles.map((t) => t.surface.toLowerCase());
  const forms =
    tiles.length === 1
      ? [tiles[0]!.base, surfaces[0]!]
      : [surfaces.join(' '), [tiles[0]!.base, ...surfaces.slice(1)].join(' ')];
  return [...new Set(forms)].map((written) => wordKey({ written }));
}
export const phrases = findPhrases(lookupKeys);

/** FR-075: folds case, accents and a leading article, so cafe finds café. */
export const searchKey = (text: string): string =>
  withoutAccents(normalizeSpanish(text)).replace(/^(?:el|la|los|las) (?=.)/, '');

const NONE: LibraryFields = { terms: [], strokeCount: null, radical: null };

/** FR-075, FR-092: a word by itself, its other forms and its meanings; a point by its pattern. */
export function libraryFields({ type, data }: { type: string; data: unknown }): LibraryFields {
  const terms = (() => {
    if (type === 'word') {
      const word = itemSchemas.word.safeParse(data).data;
      return (
        word && [
          word.written,
          word.feminine,
          word.plural,
          ...(word.spellings ?? []),
          ...word.senses.flatMap((s) => s.meanings),
        ]
      );
    }
    const point = type === 'grammar' ? itemSchemas.grammar.safeParse(data).data : undefined;
    return point && [point.pattern, point.meaning];
  })();
  if (!terms) return NONE;
  const folded = terms.flatMap((term) => (term ? [searchKey(term)] : [])).filter(Boolean);
  return { ...NONE, terms: [...new Set(folded)] };
}

/** FR-235: the forms a listed word is matched by in the sentence check. */
export function wantedForms(word: { written: string }, data?: unknown): string[] {
  const item = itemSchemas.word.safeParse(data).data;
  return [...new Set([word.written, ...(item?.spellings ?? [])])];
}
