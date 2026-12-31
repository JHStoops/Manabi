import type { Item, Tile } from '@manabi/core';
import type { AudioOrigin } from '../content/rows';

/** What a clip is generated from: an item (its plugin picks the reading), or a sentence's tiles. */
export interface AudioOwnerRow {
  plugin: string;
  /** Written form, for logs and plugins whose engine reads it. */
  text: string;
  /** Items only: what the plugin picks the reading from. */
  item: Pick<Item, 'type' | 'data' | 'overrides'> | null;
  /** Dictionary entries only: the kana reading. */
  reading?: string;
  /** Sentences only. */
  tiles: Tile[] | null;
}

export interface AudioAssetPathRow {
  path: string;
  origin: AudioOrigin;
  voice: string | null;
  text_hash: string;
}
