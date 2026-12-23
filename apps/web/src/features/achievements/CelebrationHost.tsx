import { useEffect, useRef } from 'react';
import { css, keyframes } from '@emotion/react';
import styled from '@emotion/styled';
import { Flame, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isFullScreenCelebration } from '@manabi/core';
import {
  currentCelebration,
  useCelebrationDispatch,
  useCelebrations,
} from '../../state/celebrations';
import { useApi } from '../../state/session';
import { Confetti, wash, useMotion, useSound } from '../../theme';
import { Button } from '../../ui';

// FR-165, FR-167: the one-time achievement celebration. Streak milestones fill the screen
// (Product Spec section 9); other unlocks show a centered card. Confetti and the grow-in follow
// the motion settings, the fanfare follows the sound-effects setting. #272: the title is
// translated by achievement key, and a per-language unlock names its language.

const growIn = keyframes`
  from { transform: scale(0.8); opacity: 0; }
  to { transform: none; opacity: 1; }
`;

const Backdrop = styled.div<{ full: boolean }>`
  position: fixed;
  inset: 0;
  z-index: 10;
  display: flex;
  align-items: safe center;
  justify-content: center;
  overflow-y: auto;
  padding: ${({ theme }) => theme.spacing(4)};
  background: ${({ full, theme }) =>
    full ? theme.colors.background : `color-mix(in srgb, ${theme.colors.text} 45%, transparent)`};
`;

const Panel = styled.div<{ full: boolean; motion: boolean }>`
  width: 100%;
  max-width: ${({ full }) => (full ? '480px' : '360px')};
  box-sizing: border-box;
  padding: ${({ theme }) => theme.spacing(6)};
  border-radius: ${({ theme }) => theme.radii.large};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  text-align: center;
  ${({ full }) => (full ? 'border: none;' : '')}
  animation: ${({ motion }) =>
    motion
      ? css`
          ${growIn} 0.3s ease-out
        `
      : 'none'};
  h2 {
    margin: ${({ theme }) => theme.spacing(2)} 0;
    font-size: ${({ full, theme }) => (full ? theme.fontSizes.display : theme.fontSizes.title)};
  }
`;

const Badge = styled.span<{ full: boolean }>`
  display: grid;
  place-items: center;
  width: ${({ full }) => (full ? '128px' : '88px')};
  height: ${({ full }) => (full ? '128px' : '88px')};
  margin: 0 auto ${({ theme }) => theme.spacing(4)};
  border-radius: 50%;
  background: ${({ theme }) => wash(theme, theme.lessonColors.review)};
  color: ${({ theme }) => theme.lessonColors.review};
`;

const Dismiss = styled(Button)`
  width: 100%;
  margin-top: ${({ theme }) => theme.spacing(4)};
  padding: ${({ theme }) => theme.spacing(3)};
`;

/** Shows the head of the celebration queue, records it as seen, and moves on when dismissed. */
export function CelebrationHost() {
  const { t, i18n } = useTranslation();
  const api = useApi();
  const shown = currentCelebration(useCelebrations());
  const dispatch = useCelebrationDispatch();
  const motion = useMotion();
  const play = useSound();
  const dismissRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<Element | null>(null);
  const announced = useRef<string | null>(null);
  const key = shown?.key;
  const language = shown?.language ?? null;

  // Shown once: recorded as seen as soon as it is on screen, so a reload does not show it again.
  // The ref keeps StrictMode's second effect run from playing and posting twice.
  useEffect(() => {
    const id = `${key}/${language}`;
    if (!key || announced.current === id) return;
    announced.current = id;
    if (!returnFocus.current) returnFocus.current = document.activeElement;
    play('achievement');
    dismissRef.current?.focus();
    // A failed save only means it may show again on the next load.
    api
      .POST('/api/v1/me/achievements/seen', { body: { achievements: [{ key, language }] } })
      .catch(() => undefined);
  }, [api, key, language, play]);

  // When the last one closes, focus goes back where it was (for example the results' Done link).
  useEffect(() => {
    if (key) return;
    const back = returnFocus.current;
    returnFocus.current = null;
    if (back instanceof HTMLElement && back.isConnected) back.focus();
  }, [key]);

  if (!shown) return null;
  const full = isFullScreenCelebration(shown);
  const dismiss = () => dispatch({ type: 'dismissed' });
  return (
    <Backdrop
      full={full}
      data-testid="celebration"
      data-layout={full ? 'full-screen' : 'card'}
      onKeyDown={(e) => {
        if (e.key === 'Escape') dismiss();
        // The dialog's only control keeps focus while it is open.
        if (e.key === 'Tab') e.preventDefault();
      }}
    >
      <Confetti />
      <Panel
        full={full}
        motion={motion}
        role="dialog"
        aria-modal="true"
        aria-labelledby="celebration-title"
        aria-describedby="celebration-kind"
      >
        <Badge full={full} aria-hidden="true">
          {full ? <Flame size={72} /> : <Trophy size={44} />}
        </Badge>
        <p id="celebration-kind">
          {t(full ? 'achievements.streakMilestone' : 'achievements.unlocked')}
        </p>
        <h2 id="celebration-title">
          {i18n.exists(`achievements.titles.${shown.key}`)
            ? t(`achievements.titles.${shown.key}` as 'achievements.titles.streak_7')
            : shown.title}
        </h2>
        {shown.language && (
          <p>{new Intl.DisplayNames([i18n.language], { type: 'language' }).of(shown.language)}</p>
        )}
        <Dismiss ref={dismissRef} type="button" onClick={dismiss}>
          {t('achievements.continue')}
        </Dismiss>
      </Panel>
    </Backdrop>
  );
}
