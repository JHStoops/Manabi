import type { DrawMemoryAnswer, DrawMemoryPayload } from '@manabi/core';
import { StrokeCanvas } from '../strokes/StrokeCanvas';
import type { ExerciseRendererProps } from './registry';
import { MixedText } from '../../ui';
import { PROMPT_ID, Prompt } from './ui';

// EX-12 draw from memory (FR-044, FR-073): no guide; the answer is reported once every stroke is drawn.

export default function DrawMemoryRenderer({
  payload,
  plugin,
  onAnswer,
}: ExerciseRendererProps<DrawMemoryPayload, DrawMemoryAnswer>) {
  return (
    <div>
      <Prompt id={PROMPT_ID}>
        <MixedText text={payload.prompt} lang={plugin.code} />
      </Prompt>
      <StrokeCanvas
        itemKey={payload.itemKey}
        character={payload.character}
        mode="memory"
        onComplete={(mistakes) => onAnswer({ mistakes })}
      />
    </div>
  );
}
