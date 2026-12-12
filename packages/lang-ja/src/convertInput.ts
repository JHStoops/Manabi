import { romajiToHiragana } from './romaji';

// Each katakana sits 0x60 code points after its hiragana (ー is shared).
const toKatakana = (s: string) =>
  s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

/**
 * FR-142: live romaji to kana for a field the learner is typing in. Safe to run again on its own
 * output. A romaji word starting with a capital becomes katakana ("KA", "Ka" -> カ), otherwise
 * hiragana. Katakana continues through the rest of the word, so "Ke-ki" typed key by key gives ケーキ.
 * A trailing "n" or "nn" stays as typed, since a vowel may follow ("nna" is んな).
 */
export function convertInput(text: string, mode: string): string {
  if (mode !== 'romaji') return text;
  // shortcut: a capital starts katakana that lasts to the end of the word (a word right after katakana
  // and ー counts as katakana), so there is no way back to hiragana mid-word; a space or other non-letter
  // ends it ("Ka na"). Upgrade if learners need to switch script inside a word.
  return text.replace(/[A-Za-z'-]+/g, (word, offset: number) => {
    const pending = offset + word.length === text.length ? (/[nN]+$/.exec(word)?.[0] ?? '') : '';
    const kana = romajiToHiragana(word.slice(0, word.length - pending.length));
    const katakana = /^[A-Z]/.test(word) || /[ァ-ヺ]ー*$/.test(text.slice(0, offset));
    // Letters not yet converted keep their case (upper-cased), or the next key would read as hiragana.
    return (katakana ? toKatakana(kana).toUpperCase() : kana) + pending;
  });
}
