import type { Annotation, LanguagePlugin } from '@manabi/core';

/** The mark on a stressed vowel in teaching texts: говори́ть. Russians do not write it. */
export const ACUTE = '\u0301';
const DOTS = '\u0308';

/** Without stress marks, in one form of each letter (ё, й are one character). */
export const withoutStress = (text: string): string => text.normalize('NFC').replaceAll(ACUTE, '');

/**
 * A lexicon's reading (lower case, with stress and ё) in the capitals of the text: Это is Э́то.
 * The surface itself when the two are not the same letters.
 */
export function stressed(surface: string, reading: string | null): string {
  const plain = surface.normalize('NFC');
  if (!reading || withoutStress(reading).length !== plain.length) return surface;
  let at = 0;
  return [...reading.normalize('NFC')]
    .map((c) => {
      if (c === ACUTE) return c;
      const written = plain[at++]!;
      return written === written.toLowerCase() ? c : c.toUpperCase();
    })
    .join('');
}

/**
 * FR-140: what a tile's reading adds to its surface: the stress, and the dots of a ё that most
 * texts write е. A mark is drawn on its letter. `unlearned` marks every word, as the learner's
 * learned items are characters, which Russian has none of.
 */
export const annotate: LanguagePlugin['annotate'] = (tiles, _learned, mode) => {
  if (mode === 'never') return [];
  const marks: Annotation[] = [];
  let start = 0;
  for (const { surface, reading } of tiles) {
    const plain = withoutStress(reading);
    if (reading !== surface && plain.length === surface.length) {
      let at = -1;
      for (const c of reading.normalize('NFC')) {
        if (c !== ACUTE) at++;
        const value =
          c === ACUTE ? ACUTE : /ё/i.test(c) && /е/i.test(surface[at]!) ? DOTS : undefined;
        if (value) marks.push({ start: start + at, end: start + at + 1, kind: 'mark', value });
      }
    }
    start += surface.length;
  }
  return marks;
};
