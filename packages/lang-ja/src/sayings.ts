import { sayingsMode } from '@manabi/core';
import type { SayingText } from '@manabi/core';
import { SAYINGS } from './sayingList';

const readingOf = ({ tiles }: SayingText) => tiles.map((tile) => tile.reading).join('');

/** FR-267 (#605): common sayings, a Japanese practice mode (FR-246). */
export const japaneseSayings = sayingsMode({
  title: 'Common sayings (ことわざ)',
  description: `${SAYINGS.length} proverbs and idioms that people really use, such as 猿も木から落ちる (even monkeys fall from trees).`,
  recommendedFrom: { levelCode: 'N4', unit: 1 },
  sayings: SAYINGS,
  levels: ['N5', 'N4', 'N3', 'N2', 'N1'],
  // The kana, so that the voice does not guess the reading of a kanji (FR-136).
  spoken: readingOf,
  reading: readingOf,
});
