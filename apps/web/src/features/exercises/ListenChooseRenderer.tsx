import type { ListenChoosePayload } from '@manabi/core';
import ChoiceRenderer from './ChoiceRenderer';
import { Heard } from './Heard';
import type { ExerciseRendererProps } from './registry';

// EX-07 listen and choose (FR-045): the audio, then EX-01's options and keys 1 to 4.

export default function ListenChooseRenderer(
  props: ExerciseRendererProps<ListenChoosePayload, number>,
) {
  return (
    <div>
      <Heard audio={props.payload.audio} checked={!!props.checked} plugin={props.plugin} />
      <ChoiceRenderer {...props} />
    </div>
  );
}
