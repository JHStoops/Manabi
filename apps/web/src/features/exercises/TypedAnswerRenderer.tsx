import type { TypedAnswerPayload } from '@manabi/core';
import type { ExerciseRendererProps } from './registry';
import { PromptText } from './PromptText';
import { Field, KanaField, PROMPT_ID } from './ui';

// EX-04 typed answer (FR-042): a target-language answer gets romaji-to-kana input (FR-142), a
// base-language (English) one a plain field. The player grades it through the plugin (FR-143).

export default function TypedAnswerRenderer({
  payload,
  plugin,
  onAnswer,
}: ExerciseRendererProps<TypedAnswerPayload, string>) {
  return (
    <div>
      <PromptText text={payload.prompt} word={payload.promptWord} lang={plugin.code} />
      {payload.answerLanguage === 'target' ? (
        <KanaField aria-labelledby={PROMPT_ID} plugin={plugin} onChange={onAnswer} />
      ) : (
        <Field
          aria-labelledby={PROMPT_ID}
          autoCapitalize="off"
          autoComplete="off"
          onChange={(event) => onAnswer(event.target.value)}
        />
      )}
    </div>
  );
}
