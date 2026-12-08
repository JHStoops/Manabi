import type { CharacterPracticeScript } from '@manabi/core';
import { kanaDataSchema } from './itemSchemas';

/** FR-252 (#316): a kana item's script, from its data; invalid data belongs to neither. */
const kanaScript = (data: unknown) => kanaDataSchema.safeParse(data).data?.script;

/** FR-252: the scripts Japanese offers character practice on. */
export const characterPractice: readonly CharacterPracticeScript[] = [
  {
    id: 'hiragana',
    title: 'Hiragana',
    itemType: 'kana',
    includes: (item) => kanaScript(item.data) === 'hiragana',
  },
  {
    id: 'katakana',
    title: 'Katakana',
    itemType: 'kana',
    includes: (item) => kanaScript(item.data) === 'katakana',
  },
  { id: 'kanji', title: 'Kanji', itemType: 'kanji', includes: () => true },
];
