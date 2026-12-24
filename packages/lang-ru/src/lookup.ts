import type { LibraryFields, Tile } from '@manabi/core';
import { findPhrases } from '@manabi/core';
import { normalizeRussian } from './answer';
import { itemSchemas } from './itemSchemas';

/** DR-02: a phrase such as "потому что" is one word item; keys have no spaces. */
export const wordKey = ({ written }: { written: string }): string =>
  `ru:word:${written.replace(/ /g, '_')}`;

/**
 * FR-235: the dictionary form of медленно is медленный, and of лучше it is хорошо, but such words
 * can be course words of their own: those are looked for first.
 */
export function tileForms({ surface, base }: Tile): string[] {
  const written = surface.toLowerCase();
  const isAdverb = /[ыио]й$/.test(base)
    ? /(?:(?<![ое]г)о|[шжчщлн]е|ски)$/.test(written)
    : /о$/.test(base) && /[шжчщ]е$/.test(written);
  return isAdverb && written !== base ? [written, base] : [base];
}

/**
 * FR-093: a tile by its base form, then as written; several by their surfaces joined, with the
 * first one's base form (имел в виду is иметь в виду), or with every one's.
 */
export function lookupKeys(tiles: readonly Tile[]): string[] {
  if (tiles.length === 0 || !tiles.every((t) => /\p{L}/u.test(t.surface))) return [];
  const surfaces = tiles.map((t) => t.surface.toLowerCase());
  const bases = tiles.map((t) => t.base);
  const [first] = tiles as readonly [Tile];
  const forms =
    tiles.length === 1
      ? [...tileForms(first), surfaces[0]!]
      : [surfaces, [bases[0]!, ...surfaces.slice(1)], bases].map((words) => words.join(' '));
  return [...new Set(forms)].map((written) => wordKey({ written }));
}
export const phrases = findPhrases(lookupKeys);

/** FR-075: folds case, stress marks and ё. */
export const searchKey = normalizeRussian;

const NONE: LibraryFields = { terms: [], strokeCount: null, radical: null };

/** FR-075, FR-092: a word by its forms, its partners and its meanings; a point by its pattern. */
export function libraryFields({ type, data }: { type: string; data: unknown }): LibraryFields {
  const terms = (() => {
    if (type === 'word') {
      const word = itemSchemas.word.safeParse(data).data;
      return (
        word && [
          word.written,
          ...(word.spellings ?? []),
          ...(word.forms ?? []),
          ...(word.partners ?? []),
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
