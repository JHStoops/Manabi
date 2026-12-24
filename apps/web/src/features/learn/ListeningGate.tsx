import type { Dispatch } from 'react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSpeech } from '../audio/speech';
import { LISTENING_SKIP_MS } from './lessonPlayer';
import type { PlayerAction } from './lessonPlayer';
import { SkipButton } from './playerStyles';

/** FR-134: until when this learner can't listen; kept across lessons and reloads, per user. */
const skipKey = (userId: number | undefined) => `manabi.listeningSkippedUntil.${userId ?? ''}`;
function storedSkip(key: string): number {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0; // Storage blocked: the skip lasts this page only.
  }
}

/**
 * FR-134, FR-135: tells the player whether the device has a voice and whether the learner can't
 * listen now, and offers "can't listen now" on a listening exercise (`offer`). The skip lasts 15
 * minutes; skipped exercises are no answers, so they cost no accuracy.
 */
export function ListeningGate({
  dispatch,
  offer,
  userId,
}: {
  dispatch: Dispatch<PlayerAction>;
  offer: boolean;
  userId: number | undefined;
}) {
  const { t } = useTranslation();
  const { canSpeak } = useSpeech();
  const key = skipKey(userId);
  const [until, setUntil] = useState(() => storedSkip(key));
  useEffect(() => dispatch({ type: 'canSpeak', canSpeak }), [dispatch, canSpeak]);
  useEffect(() => {
    const left = until - Date.now();
    if (left <= 0) return;
    dispatch({ type: 'listeningOff', off: true });
    const timer = setTimeout(() => dispatch({ type: 'listeningOff', off: false }), left);
    return () => clearTimeout(timer);
  }, [dispatch, until]);
  if (!offer) return null;
  return (
    <SkipButton
      variant="quiet"
      type="button"
      onClick={() => {
        const next = Date.now() + LISTENING_SKIP_MS;
        try {
          localStorage.setItem(key, String(next));
        } catch {
          // Storage blocked: the skip lasts this page only.
        }
        setUntil(next);
      }}
    >
      {t('player.cantListen')}
    </SkipButton>
  );
}
