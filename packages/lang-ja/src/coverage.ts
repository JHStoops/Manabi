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

// Owner decision on #147: ichidan verbs that are words of their own, not potentials of the godan
// verb they look like (切れる "run out", not "can cut" 切る).
// shortcut: common pairs only, authors fix rarer ones in the sentence editor; add a pair here
// once authors report fixing it.
const NOT_POTENTIAL = new Set([
  ...['切れる', '売れる', '取れる', '知れる', '折れる', '割れる', '破れる', '入れる'],
  ...['抜ける', '溶ける', '解ける', '焼ける', '欠ける', '砕ける', '裂ける', '開ける', '空ける'],
  ...['明ける', '向ける', '付ける', '届ける', '続ける', '片付ける', '見付ける', '建てる'],
  ...['立てる', '育てる', '揃える', '並べる', '浮かべる', '伝える', '間違える', '痛める'],
  ...['緩める', '休める', '含める', '進める', '沈める', '止める'],
]);

/**
 * A tile's forms, most likely first: its base form, then, for a verb that may be a godan
 * potential form (kuromoji gives 話せる its own base form), the dictionary verb (話す).
 */
export function tileForms(tile: Tile): string[] {
  const { base } = tile;
  const ending =
    base.endsWith('る') && !NOT_POTENTIAL.has(base) ? POTENTIAL[base.at(-2) ?? ''] : undefined;
  return ending && base.length > 2 ? [base, base.slice(0, -2) + ending] : [base];
}
