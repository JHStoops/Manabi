import { sayingsMode } from '@manabi/core';
import { SAYINGS } from './sayingList';

/** FR-267 (#606): common sayings, a Russian practice mode (FR-246). */
export const russianSayings = sayingsMode({
  title: 'Common sayings (пословицы)',
  description: `${SAYINGS.length} proverbs and set phrases that people really use, such as Работа не волк, в лес не убежит (work is not a wolf, it won't run off into the forest).`,
  recommendedFrom: { levelCode: 'A2', unit: 1 },
  sayings: SAYINGS,
  levels: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
  // With the stress, for the voice as for the eye (FR-136).
  spoken: ({ tiles }) => tiles.map((tile) => tile.reading).join(' '),
  // The words of the card already carry their marks.
  reading: () => null,
});
