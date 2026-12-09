import type { LanguagePlugin, LibraryItem, TeachingCardItem } from '@manabi/core';

/**
 * A library item as `LanguagePlugin.teachingCard` reads it (#368). Its data already has the
 * author's overrides applied (DR-09), so it adds none.
 */
export const cardItem = ({ key, type, data }: LibraryItem): TeachingCardItem => ({
  key,
  type,
  data,
  overrides: {},
});

/**
 * The library shows an item outside any lesson section, so a section's teaching extras (FR-141:
 * romaji in the kana section) stay out.
 */
export const LIBRARY_SECTION = '';

/** A word listed on a character's page, read by the plugin; its meaning is its first sense's. */
export function listedWord(plugin: LanguagePlugin, item: LibraryItem) {
  const card = plugin.teachingCard(cardItem(item), LIBRARY_SECTION);
  return { ...card, meaning: card.senses?.[0]?.meanings.join(', ') ?? card.meaning };
}
