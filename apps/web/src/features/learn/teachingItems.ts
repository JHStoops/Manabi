import type { Item, TeachingCard, Tile } from '@manabi/core';

/**
 * FR-093 (owner decision on #76): text that is exactly one item is tappable as that item. Its
 * reading is its surface, so it gets no furigana (a meaning card does not show the reading).
 */
export const itemTile = (item: Item, term: string): Tile => ({
  surface: term,
  base: term,
  reading: term,
  itemId: item.id,
});

/**
 * The distinct new items of these teaching cards, in card order. Refresher cards re-present items
 * from earlier lessons, so they are left out (FR-041, #256).
 */
export const newItems = (cards: readonly TeachingCard[]) => [
  ...new Map(cards.filter((c) => !c.refresher).map((c) => [c.item.id, c.item])).values(),
];
