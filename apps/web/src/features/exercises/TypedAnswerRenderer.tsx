import { useId } from 'react';
import type { TypedAnswerPayload } from '@manabi/core';
import type { ExerciseRendererProps } from './registry';
import { PromptText } from './PromptText';
import { Field, KanaField } from './ui';

// EX-04 typed answer (FR-042): a target-language answer gets romaji-to-kana input (FR-142), a
// base-language (English) one a plain field. The player grades it through the plugin (FR-143).

export default function TypedAnswerRenderer({
  payload,
  plugin,
  onAnswer,
}: ExerciseRendererProps<TypedAnswerPayload, string>) {
  const promptId = useId();
  return (
    <div>
      <PromptText
        id={promptId}
        text={payload.prompt}
        word={payload.promptWord}
        lang={plugin.code}
      />
      {payload.answerLanguage === 'target' ? (
        <KanaField aria-labelledby={promptId} plugin={plugin} onChange={onAnswer} />
      ) : (
        <Field
          aria-labelledby={promptId}
          autoCapitalize="off"
          autoComplete="off"
          onChange={(event) => onAnswer(event.target.value)}
        />
      )}
    </div>
  );
}
