import { useState } from 'react';
import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import { Turtle, Volume2 } from 'lucide-react';
import { Button } from '../../ui';
import { clipUrl, useSpeech } from './speech';
import type { ClipOwner, Utterance } from './speech';

const Pair = styled.span`
  display: inline-flex;
  gap: ${({ theme }) => theme.spacing(2)};
  vertical-align: middle;
`;

const spin = keyframes`to { transform: rotate(1turn); }`;
const appear = keyframes`from { visibility: hidden; }`;

const Speaker = styled(Button)`
  position: relative;
  width: 52px;
  padding: 0;
  color: ${({ theme }) => theme.colors.primary};
`;

/** Laid over the icon, so the button keeps its size; after 150 ms, so a stored clip shows none. */
const Spinner = styled.span`
  position: absolute;
  width: 1.5em;
  height: 1.5em;
  border: 3px solid ${({ theme }) => theme.colors.border};
  border-top-color: ${({ theme }) => theme.colors.primary};
  border-radius: 50%;
  animation:
    ${spin} 0.8s linear infinite,
    ${appear} 150ms step-end;
`;

type SpeakerProps = Utterance & {
  slow?: boolean;
  what: 'word' | 'example' | 'answer';
  /** FR-130: the item or sentence whose server clip plays; the device voice when absent. */
  owner?: ClipOwner | null;
};

/**
 * FR-135, IF-03: a native button; renders nothing when there is no server clip and the device
 * has no voice. FR-139 (#454): busy from the press until the sound starts, as a clip played for
 * the first time is generated then.
 */
export function SpeakerButton({ slow = false, what, owner, ...utterance }: SpeakerProps) {
  const { t } = useTranslation();
  const { canSpeak, speak } = useSpeech();
  const [loading, setLoading] = useState(false);
  const clip = utterance.clip ?? (owner ? () => Promise.resolve(clipUrl(owner)) : undefined);
  // FR-135: hidden only when neither a server clip nor a device voice can speak it.
  if (!canSpeak && !clip) return null;
  return (
    <Speaker
      variant="secondary"
      type="button"
      aria-label={t(slow ? 'audio.playSlow' : 'audio.play', { what: t(`audio.what.${what}`) })}
      aria-busy={loading}
      aria-disabled={loading}
      onClick={() => {
        if (loading) return;
        setLoading(true);
        void speak({ ...utterance, clip, rate: slow ? 0.5 : 1 }).finally(() => setLoading(false));
      }}
    >
      {slow ? <Turtle size={22} aria-hidden="true" /> : <Volume2 size={22} aria-hidden="true" />}
      {loading && <Spinner aria-hidden="true" />}
    </Speaker>
  );
}

/** FR-133, Product Spec section 8: the speaker button and the 0.5-speed one beside it. */
export function SpeakerButtons(props: Omit<SpeakerProps, 'slow'>) {
  const { canSpeak } = useSpeech();
  if (!canSpeak && !props.owner && !props.clip) return null;
  return (
    <Pair>
      <SpeakerButton {...props} />
      <SpeakerButton {...props} slow />
    </Pair>
  );
}
