import { FILL_BLANK_TYPE, TYPED_ANSWER_TYPE } from '@manabi/core';
import type {
  FillBlankPayload,
  LanguagePlugin,
  TypedAnswerPayload,
  WordBankPayload,
} from '@manabi/core';

// FR-144: the word-bank form of a typed exercise. shortcut: only EX-04 and EX-05 exist yet; add
// EX-08 and EX-10 here when their types land. The bank holds the first accepted answer's tiles
// plus the payload's wrong words (the server adds 2 to 4); an answer of one tile (the bank would
// be the answer) gets no bank form. Owner decision on #268.

/**
 * The tile form of a typed exercise, or null when it has none (a type that is not typed, a
 * fill-blank with options, or an answer of fewer than two tiles). Tiles come from the plugin's
 * `tokenize`, which returns the stored tiles as they are and falls back only when none are stored.
 */
export function toWordBankPayload(
  type: string,
  payload: unknown,
  plugin: LanguagePlugin,
): WordBankPayload | null {
  let prompt: string;
  if (type === TYPED_ANSWER_TYPE) {
    prompt = (payload as TypedAnswerPayload).prompt;
  } else if (type === FILL_BLANK_TYPE && !(payload as FillBlankPayload).options) {
    const { prompt: meaning, before, after } = payload as FillBlankPayload;
    prompt = `${meaning} ${before}＿＿${after}`;
  } else {
    return null;
  }
  const { accept, wrongWords } = payload as TypedAnswerPayload;
  const first = accept[0]!;
  const tiles = plugin.tokenize(first);
  if (tiles.length < 2) return null;
  return {
    prompt,
    answer: { text: first.text, tiles },
    distractors: wrongWords ?? [],
    acceptedOrders: [tiles.map((_, i) => i)],
  };
}

/**
 * The text to grade for tiles placed in `order`, indexes into `[...answer.tiles, ...distractors]`
 * as the word bank sends them. The right order sends the accepted text as written (it keeps
 * punctuation and spacing the tiles lack); any other order is wrong whatever the join, so a plain
 * join does. An order using a wrong word is wrong even if its surface repeats an answer word, so
 * it gets a NUL after the join, which no accepted answer has.
 */
export function answerFromTiles(bank: WordBankPayload, order: number[]): string {
  const tiles = bank.answer.tiles;
  const surfaces = order.map((i) => [...tiles, ...bank.distractors][i]!.surface);
  if (order.some((i) => i >= tiles.length)) return `${surfaces.join(' ')}\u0000`;
  const right = tiles.map((tile) => tile.surface);
  return surfaces.join('\u0000') === right.join('\u0000') ? bank.answer.text : surfaces.join(' ');
}
