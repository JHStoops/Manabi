import type { Tile } from '@manabi/core';
import { lookupKeys, phrases } from './lookup';

// FR-093 (#76): lookup keys and phrase longest-match for tap-to-define.

const tile = (surface: string, reading: string, base = surface): Tile => ({
  surface,
  base,
  reading,
});
const onegai = tile('お願い', 'おねがい');
const shi = tile('し', 'し', 'する');
const masu = tile('ます', 'ます');

describe('lookupKeys', () => {
  it('looks a word up by its base form, with its reading when not inflected', () => {
    expect(lookupKeys([tile('水', 'みず')])).toEqual(['ja:word:水:みず', 'ja:word:水:']);
    expect(lookupKeys([tile('食べ', 'たべ', '食べる')])).toEqual(['ja:word:食べる:']);
    expect(lookupKeys([tile('アイス', 'あいす')])).toEqual([
      'ja:word:アイス:あいす',
      'ja:word:アイス:',
    ]);
  });

  it('looks a phrase up by its surfaces and readings joined, exactly', () => {
    expect(lookupKeys([onegai, shi, masu])).toEqual(['ja:word:お願いします:おねがいします']);
  });

  it('never looks up text that is not Japanese', () => {
    expect(lookupKeys([tile('OK', 'OK')])).toEqual([]);
    expect(lookupKeys([onegai, tile('3', '3')])).toEqual([]);
    expect(lookupKeys([])).toEqual([]);
  });
});

describe('phrases', () => {
  const knownKeys =
    (...keys: string[]) =>
    (key: string) =>
      keys.includes(key);

  it('finds the longest known run, so a phrase beats its words', () => {
    const tiles = [tile('どうぞ', 'どうぞ'), onegai, shi, masu];
    const known = knownKeys('ja:word:お願い:おねがい', 'ja:word:お願いします:おねがいします');
    expect(phrases(tiles, known)).toEqual([{ start: 1, end: 4 }]);
  });

  it('prefers the longer of two overlapping phrases and goes on after it', () => {
    const tiles = [tile('いただき', 'いただき', 'いただく'), masu, onegai, shi, masu];
    const known = knownKeys(
      'ja:word:いただきます:いただきます',
      'ja:word:お願いし:おねがいし',
      'ja:word:お願いします:おねがいします',
    );
    expect(phrases(tiles, known)).toEqual([
      { start: 0, end: 2 },
      { start: 2, end: 5 },
    ]);
  });

  it('never makes a phrase of one tile, nor of more than 6', () => {
    const seven = Array.from({ length: 7 }, () => tile('あ', 'あ'));
    expect(phrases([onegai], knownKeys('ja:word:お願い:おねがい'))).toEqual([]);
    expect(phrases(seven, knownKeys('ja:word:あああああああ:あああああああ'))).toEqual([]);
    expect(phrases(seven, knownKeys('ja:word:ああああああ:ああああああ'))).toEqual([
      { start: 0, end: 6 },
    ]);
  });
});
