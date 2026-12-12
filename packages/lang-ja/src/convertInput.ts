import { romajiToHiragana } from './romaji';

// Each katakana sits 0x60 code points after its hiragana (ー is shared).
const toKatakana = (s: string) =>
  s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

/**
 * FR-142: live romaji to kana for a field the learner is typing in. Safe to run again on its own
 * output. A romaji word starting with a capital becomes katakana ("KA", "Ka" -> カ), otherwise
 * hiragana, even right after katakana ("KE-KIwo" -> ケーキを). Since each keystroke is converted, every
 * katakana syllable typed live needs its own capital ("Ke-Ki" or "KE-KI" -> ケーキ, "Ke-ki" -> ケーき).
 * A trailing "n" or "nn" stays as typed, since a vowel may follow ("nna" is んな).
 */
export function convertInput(text: string, mode: string): string {
  if (mode !== 'romaji') return text;
  // shortcut: only a capital makes katakana, read per word, so a lowercase word right after katakana is
  // hiragana and live katakana needs a capital per syllable; upgrade if learners find that too fiddly.
  return text.replace(/[A-Za-z'-]+/g, (word, offset: number) => {
    const pending = offset + word.length === text.length ? (/[nN]+$/.exec(word)?.[0] ?? '') : '';
    const kana = romajiToHiragana(word.slice(0, word.length - pending.length));
    // Letters not yet converted keep their case (upper-cased), or the next key would read as hiragana.
    return (/^[A-Z]/.test(word) ? toKatakana(kana).toUpperCase() : kana) + pending;
  });
}
