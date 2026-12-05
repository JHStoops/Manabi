import type { Tile } from '@manabi/core';
import { wordDataSchema } from './itemSchemas';

// FR-235 (#147): which wanted word a sentence's tile counts as in the coverage check.

/** A wanted word's forms: written, read, and the other spellings its item has (ご飯 for 御飯). */
export function wantedForms(word: { written: string; reading: string }, data?: unknown): string[] {
  const spellings = wordDataSchema.safeParse(data).data?.spellings ?? [];
  return [...new Set([word.written, word.reading, ...spellings])];
}

// A godan potential verb's last kana before る, and its dictionary ending: 話せる → 話す.
const POTENTIAL: Record<string, string> = {
  え: 'う',
  け: 'く',
  げ: 'ぐ',
  せ: 'す',
  て: 'つ',
  ね: 'ぬ',
  べ: 'ぶ',
  め: 'む',
  れ: 'る',
};

/**
 * A tile's forms, most likely first: its base form, then, for a verb that may be a godan
 * potential form (kuromoji gives 話せる its own base form), the dictionary verb (話す).
 * shortcut: any e-row + る base is tried as a potential, so an unlisted ichidan verb (焼ける) can
 * count as a listed godan one (焼く); upgrade with a dictionary check if authors report it.
 */
export function tileForms(tile: Tile): string[] {
  const { base } = tile;
  const ending = base.endsWith('る') ? POTENTIAL[base.at(-2) ?? ''] : undefined;
  return ending && base.length > 2 ? [base, base.slice(0, -2) + ending] : [base];
}
