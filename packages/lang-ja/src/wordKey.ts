/** DR-02: a level-list word's item key, e.g. `ja:word:水:みず`. */
export const wordKey = (word: { written: string; reading: string }): string =>
  `ja:word:${word.written}:${word.reading}`;
