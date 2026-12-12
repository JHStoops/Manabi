import {
  dictationPayloadSchema,
  fillBlankPayloadSchema,
  reorderPayloadSchema,
  typedAnswerPayloadSchema,
  wordBankPayloadSchema,
  DICTATION_TYPE,
  FILL_BLANK_TYPE,
  REORDER_TYPE,
  TYPED_ANSWER_TYPE,
  WORD_BANK_TYPE,
} from '@manabi/core';
import type { LanguagePlugin } from '@manabi/core';
import { itemClip, sentenceClip, wordOf } from './generators';

/**
 * FR-130 (#322): the clip for an exercise that did not come from a generator (a pin, an authored
 * exercise, a session saved before #276), by the same rules the generators name theirs: a
 * sentence's clip for its exact text, a word's clip for its written form or reading. A payload
 * that does not parse names no clip: stored payloads are not trusted to be well formed.
 */
export const answerClip: NonNullable<LanguagePlugin['answerClip']> = (
  { type, payload },
  { taughtItems, sentences },
) => {
  const wordFor = (id: number | null | undefined) => {
    const item = taughtItems.find((i) => i.id === id);
    return item && { item, word: wordOf(item) };
  };
  switch (type) {
    case WORD_BANK_TYPE:
    case REORDER_TYPE: {
      const schema = type === WORD_BANK_TYPE ? wordBankPayloadSchema : reorderPayloadSchema;
      const text = schema.safeParse(payload).data?.answer.text;
      const sentence = sentences.find((s) => s.text === text);
      return sentence && sentenceClip(sentence.id);
    }
    case TYPED_ANSWER_TYPE: {
      const data = typedAnswerPayloadSchema.safeParse(payload).data;
      const first = data?.accept[0];
      const entry = wordFor(first?.tiles.length === 1 ? first.tiles[0]!.itemId : undefined);
      return data?.answerLanguage === 'target' &&
        entry?.word &&
        [entry.word.written, entry.word.reading].includes(first!.text)
        ? itemClip(entry.item)
        : undefined;
    }
    case FILL_BLANK_TYPE: {
      const data = fillBlankPayloadSchema.safeParse(payload).data;
      const tile = data?.accept[0]?.tiles[0];
      const entry = wordFor(data?.itemId);
      // A blank in another form (a conjugation) is not what the word's clip says.
      return entry?.word && tile?.itemId === data?.itemId && tile?.reading === entry.word.reading
        ? itemClip(entry.item)
        : undefined;
    }
    case DICTATION_TYPE: {
      const audio = dictationPayloadSchema.safeParse(payload).data?.audio;
      return audio?.sentenceId
        ? sentenceClip(audio.sentenceId)
        : audio?.itemId
          ? ({ type: 'item', id: audio.itemId } as const)
          : undefined;
    }
    default:
      return undefined;
  }
};
