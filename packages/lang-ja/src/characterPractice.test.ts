import type { Item } from '@manabi/core';
import { characterPractice } from './characterPractice';

// FR-252 (#316): script classification of kana items for character practice.

const item = (type: string, data: unknown): Item => ({ type, data }) as unknown as Item;
const kana = (character: string, script: string) =>
  item('kana', { character, script, romaji: 'a' });
const script = (id: string) => characterPractice.find((s) => s.id === id)!;

describe('characterPractice', () => {
  it('lists hiragana, katakana and kanji in menu order with their item types', () => {
    expect(characterPractice.map((s) => [s.id, s.itemType])).toEqual([
      ['hiragana', 'kana'],
      ['katakana', 'kana'],
      ['kanji', 'kanji'],
    ]);
  });

  it('puts a kana in its own script only', () => {
    const hira = kana('あ', 'hiragana');
    const kata = kana('ア', 'katakana');
    expect([hira, kata].map((i) => script('hiragana').includes(i))).toEqual([true, false]);
    expect([hira, kata].map((i) => script('katakana').includes(i))).toEqual([false, true]);
  });

  it('puts a kana with invalid data in neither script', () => {
    for (const bad of [
      kana('ア', 'hiragana'), // character not of its script
      kana('あ', 'greek'),
      item('kana', null),
      item('kana', {}),
    ]) {
      expect(script('hiragana').includes(bad)).toBe(false);
      expect(script('katakana').includes(bad)).toBe(false);
    }
  });

  it('includes every kanji', () => {
    expect(script('kanji').includes(item('kanji', {}))).toBe(true);
    expect(script('kanji').includes(item('kanji', { character: '水' }))).toBe(true);
  });
});
