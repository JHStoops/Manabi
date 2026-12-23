import { listeningAudioSchema } from '@manabi/core';
import type { LanguagePlugin, ListeningAudio } from '@manabi/core';
import type { ClipOwner } from '../audio/speech';
import { SpeakerButtons } from '../audio/SpeakerButton';
import styled from '@emotion/styled';
import { Prompt } from './ui';

/** The clip is the question here, so its buttons are large. */
const Player = styled.div`
  margin-bottom: ${({ theme }) => theme.spacing(5)};
  > p {
    margin: ${({ theme }) => theme.spacing(4)} 0 0;
  }
  button {
    width: 72px;
    height: 64px;
  }
`;

/** FR-130, #394: what a listening exercise plays the clip of; null when it has none. */
export function audioOwner(audio: unknown): ClipOwner | null {
  const parsed = listeningAudioSchema.safeParse(audio).data;
  if (parsed?.sentenceId) return { type: 'sentence', id: parsed.sentenceId };
  if (parsed?.sessionClip) return { type: 'session', ...parsed.sessionClip };
  return parsed?.itemId ? { type: 'item', id: parsed.itemId } : null;
}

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
  const owner = audioOwner(audio);
  return (
    <Player>
      <SpeakerButtons
        what={audio.sentenceId ? 'example' : 'word'}
        reading={audio.reading}
        owner={owner}
      />
      {checked && (
        <Prompt as="p" lang={plugin.code}>
          {audio.text}
        </Prompt>
      )}
    </Player>
  );
}
