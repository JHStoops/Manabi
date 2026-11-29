import type { LanguagePlugin, ListeningAudio } from '@manabi/core';
import { SpeakerButtons } from '../audio/SpeakerButton';
import { Prompt } from './ui';

/**
 * FR-045, Product Spec section 8: the speaker buttons of a listening exercise (EX-07, EX-08),
 * playing its item's or sentence's clip (FR-130), and what was said, hidden until checked.
 */
export function Heard({
  audio,
  checked,
  plugin,
}: {
  audio: ListeningAudio;
  checked: boolean;
  plugin: LanguagePlugin;
}) {
  const owner = audio.sentenceId
    ? { type: 'sentence' as const, id: audio.sentenceId }
    : audio.itemId
      ? { type: 'item' as const, id: audio.itemId }
      : null;
  return (
    <div>
      <SpeakerButtons
        what={audio.sentenceId ? 'example' : 'word'}
        reading={audio.reading}
        owner={owner}
      />
      {checked && <Prompt lang={plugin.code}>{audio.text}</Prompt>}
    </div>
  );
}
