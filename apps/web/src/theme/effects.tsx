import styled from '@emotion/styled';
import { keyframes } from '@emotion/react';
import { useSettings } from '../state/session';
import { useMediaQuery } from './useMediaQuery';

// FR-167: animations and sound effects follow the learner's settings; the device's
// reduced-motion preference is honored regardless.

/** False when the learner or the device asks for reduced motion. */
export function useMotion(): boolean {
  const deviceReduces = useMediaQuery('(prefers-reduced-motion: reduce)');
  return !useSettings().reducedMotion && !deviceReduces;
}

// Short soft tones (frequency in Hz, in order) instead of audio files: nothing to load or license.
// Each note is a sine with a gain envelope (quick attack, smooth decay) so it never clicks.
const effects = {
  correct: { hz: [523, 784], decay: 0.35 },
  wrong: { hz: [262], decay: 0.3 },
  complete: { hz: [523, 659, 784, 1047], decay: 0.9 },
  // FR-165: an achievement unlocked.
  achievement: { hz: [784, 988, 1175, 1568], decay: 0.7 },
};
const PEAK_GAIN = 0.12;
const NOTE_GAP_S = 0.12;

/** Returns play(effect); it does nothing when sound effects are off or the browser has no Web Audio. */
export function useSound(): (effect: keyof typeof effects) => void {
  const { soundEffects } = useSettings();
  return (effect) => {
    if (!soundEffects || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    const { hz, decay } = effects[effect];
    hz.forEach((freq, i) => {
      const start = ctx.currentTime + i * NOTE_GAP_S;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(PEAK_GAIN, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + decay);
    });
    setTimeout(() => void ctx.close(), (hz.length * NOTE_GAP_S + 1.2) * 1000);
  };
}

const fall = keyframes`
  from { transform: translateY(-10vh) rotate(0); opacity: 1; }
  to { transform: translateY(100vh) rotate(540deg); opacity: 0; }
`;
const Piece = styled.span<{ n: number }>`
  position: fixed;
  top: 0;
  left: ${({ n }) => (n * 37) % 100}%;
  width: 10px;
  height: 14px;
  background: ${({ theme, n }) => theme.sectionColors[n % theme.sectionColors.length]};
  animation: ${fall} ${({ n }) => 2 + (n % 5) * 0.4}s ease-in ${({ n }) => (n % 7) * 0.1}s forwards;
  pointer-events: none;
`;

/** Decorative confetti; renders nothing when motion is reduced. */
export function Confetti() {
  if (!useMotion()) return null;
  return (
    <div aria-hidden="true" data-testid="confetti">
      {Array.from({ length: 30 }, (_, n) => (
        <Piece key={n} n={n} />
      ))}
    </div>
  );
}
