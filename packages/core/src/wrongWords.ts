import { FILL_BLANK_TYPE } from './exercises/fill_blank';
import { TYPED_ANSWER_TYPE } from './exercises/typed_answer';
import type { GeneratorContext, LanguagePlugin } from './languagePlugin';
import type { AnswerCheckPayload, Tile } from './sentence';
import { shuffle } from './spacedLanguage';

/** FR-144: most wrong words a typed exercise's word bank gets, and fewest worth showing. */
export const WRONG_WORDS_MAX = 4;
export const WRONG_WORDS_MIN = 2;

/**
 * FR-144: 2 to 4 wrong words for the word-bank form of a typed sentence exercise (EX-04 answered
 * in the course language, EX-05 without options), from the tiles of the lesson's taught words.
 * A word that fits an accepted answer is never one; the plugin's `checkAnswer` decides. Fewer than
 * 2 found, or an exercise with no bank form (first answer under 2 tiles): none.
 */
export function pickWrongWords(
  type: string,
  payload: unknown,
  plugin: LanguagePlugin,
  context: GeneratorContext,
): Tile[] {
  const p = payload as AnswerCheckPayload & { answerLanguage?: string; options?: unknown };
  const typed = type === TYPED_ANSWER_TYPE && p.answerLanguage === 'target';
  if (!typed && !(type === FILL_BLANK_TYPE && !p.options)) return [];
  if (plugin.tokenize(p.accept[0]!).length < 2) return [];
  const testsKanji = p.testsKanji ?? false;
  const answerTiles = p.accept.flatMap((a) => plugin.tokenize(a));
  // A stored answer may have no tiles, so its words come from a coarse tokenization (Japanese: one
  // kana run): a word that occurs in an answer's text is ruled out too, in any language.
  const inAnswer = (t: Tile) =>
    p.accept.some((a) => a.text.includes(t.surface) || a.text.includes(t.reading));
  const fitsAnswer = (surface: string) =>
    plugin.checkAnswer(surface, p.accept, testsKanji).result !== 'wrong' ||
    answerTiles.some(
      (t) =>
        plugin.checkAnswer(surface, [{ text: t.surface, tiles: [t] }], testsKanji).result !==
        'wrong',
    );
  const seen = new Set<string>();
  const picked: Tile[] = [];
  for (const tile of shuffle(context.sentences.flatMap((s) => s.tokens))) {
    if (picked.length === WRONG_WORDS_MAX) break;
    if (tile.itemId == null || seen.has(tile.surface)) continue;
    seen.add(tile.surface);
    if (!inAnswer(tile) && !fitsAnswer(tile.surface)) picked.push(tile);
  }
  return picked.length < WRONG_WORDS_MIN ? [] : picked;
}
