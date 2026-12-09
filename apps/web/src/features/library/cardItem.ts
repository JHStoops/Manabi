import type { Item, LibraryItem } from '@manabi/core';

/**
 * A library item as `LanguagePlugin.teachingCard` takes it (#368). Its data already has the
 * author's overrides applied (DR-09), so it adds none; the card reads only the item's type, key
 * and data, never the course or source fields a library item leaves out.
 */
export const cardItem = (item: LibraryItem): Item =>
  ({ ...item, overrides: {} }) as unknown as Item;
