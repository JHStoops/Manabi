import { useId } from 'react';
import type { DictationPayload } from '@manabi/core';
import { Heard } from './Heard';
import type { ExerciseRendererProps } from './registry';
import { KanaField, Prompt } from './ui';

// EX-08 dictation (FR-045): type what you hear, with romaji-to-kana input (FR-142).

export default function DictationRenderer({
  payload,
  plugin,
  onAnswer,
  checked,
}: ExerciseRendererProps<DictationPayload, string>) {
  const promptId = useId();
  return (
    <div>
      <Prompt id={promptId}>{payload.prompt}</Prompt>
      <Heard audio={payload.audio} checked={!!checked} plugin={plugin} />
      <KanaField aria-labelledby={promptId} plugin={plugin} onChange={onAnswer} />
    </div>
  );
}
