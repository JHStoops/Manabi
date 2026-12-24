import styled from '@emotion/styled';
import { Check, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { contrastRatio, panel, tapTarget, wash } from '../../theme';
import { Button } from '../../ui';

// NFR-31: every feedback color comes with an icon (and text).
export const icons = {
  correct: <Check size={18} strokeWidth={3.5} />,
  tryAgain: '!',
  wrong: <X size={18} strokeWidth={3.5} />,
};
export type Tone = keyof typeof icons;

/** IF-12 (#451): from here up the action sits under the content, not at the bottom of the screen. */
const WIDE = '@media (min-width: 768px)';

// Product Spec section 2: full screen at all sizes, outside the tab layout.
export const Screen = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  max-width: 640px;
  margin: 0 auto;
  padding: ${({ theme }) => theme.spacing(3)} ${({ theme }) => theme.spacing(4)} 0;
  ${WIDE} {
    padding: ${({ theme }) => theme.spacing(4)};
    padding-top: ${({ theme }) => theme.spacing(8)};
  }
`;

export const Top = styled.header`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(3)};
  margin-bottom: ${({ theme }) => theme.spacing(6)};
  progress {
    flex: 1;
    height: 14px;
  }
`;

export const Close = styled(Link)`
  ${({ theme }) => tapTarget(theme)};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-left: -${({ theme }) => theme.spacing(2)};
  border-radius: 50%;
  color: ${({ theme }) => theme.colors.textMuted};
  text-decoration: none;
  &:hover {
    color: ${({ theme }) => theme.colors.text};
  }
`;

export const Body = styled.main`
  flex: 1;
  padding-bottom: ${({ theme }) => theme.spacing(4)};
  ${WIDE} {
    flex: none;
  }
  &:focus {
    outline: none;
  }
  > [role='note'] {
    padding: ${({ theme }) => theme.spacing(3)} ${({ theme }) => theme.spacing(4)};
    border-radius: ${({ theme }) => theme.radii.medium};
    background: ${({ theme }) => wash(theme, theme.colors.primary, 10)};
    text-align: center;
  }
`;

/**
 * The feedback and what to do next, one block: at the bottom of the screen on phones, tinted edge
 * to edge by how the answer was; directly under the content, as a card, from 768 px (IF-12).
 */
export const Dock = styled.div<{ tone: Tone | null }>`
  position: sticky;
  bottom: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing(3)};
  margin: 0 -${({ theme }) => theme.spacing(4)};
  padding: ${({ theme }) => theme.spacing(4)};
  padding-bottom: max(${({ theme }) => theme.spacing(4)}, env(safe-area-inset-bottom));
  background: ${({ tone, theme }) =>
    tone ? wash(theme, theme.colors[tone], 14) : theme.colors.background};
  /* On a short or zoomed screen it would hide the exercise (WCAG 1.4.10, 2.4.11). */
  @media (max-height: 480px) {
    position: static;
  }
  ${WIDE} {
    position: static;
    margin: 0;
    padding: ${({ tone, theme }) => (tone ? theme.spacing(5) : `${theme.spacing(4)} 0`)};
    border-radius: ${({ theme }) => theme.radii.large};
  }
  > p {
    margin: 0;
  }
`;

export const Bar = styled.div<{ tone: Tone | null }>`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing(3)};
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 1.35;
  /* Empty, it still announces, but takes up no gap. */
  &:empty {
    margin-bottom: -${({ theme }) => theme.spacing(3)};
  }
  [aria-hidden] {
    flex: none;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    margin-top: -2px;
    border-radius: 50%;
    background: ${({ tone, theme }) => (tone ? theme.colors[tone] : 'none')};
    /* WCAG 1.4.11: the icon needs 3:1 on its tone. */
    color: ${({ tone, theme }) =>
      tone && contrastRatio(theme.colors[tone], '#ffffff') < 3 ? '#000000' : '#ffffff'};
  }
`;

/** The answer's words and its sound, on one line where they fit. */
export const Said = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing(2)} ${({ theme }) => theme.spacing(4)};
  &:empty {
    display: none;
  }
  > p {
    margin: 0;
    font-size: 1.125rem;
  }
`;

export const Action = styled(Button)`
  width: 100%;
  min-height: 52px;
  font-size: 1.0625rem;
`;

export const DoneLink = Action.withComponent(Link);

export const Term = styled.p`
  margin: ${({ theme }) => theme.spacing(2)} 0 ${({ theme }) => theme.spacing(5)};
  font-size: 4rem;
  line-height: 1.3;
  text-align: center;
`;

/** FR-267: a whole saying, which has to fit a phone. */
export const Phrase = styled(Term)`
  font-size: 2rem;
  line-height: 1.6;
`;

/** Room for the readings above each line. */
export const Example = styled.dd`
  line-height: 1.9;
`;

export const Card = styled.div`
  ${({ theme }) => panel(theme)};
  padding: ${({ theme }) => theme.spacing(5)};
  ${WIDE} {
    max-height: 60dvh;
    overflow-y: auto;
  }
  dl {
    margin: 0;
  }
  ${Term} ~ dl,
  ${Phrase} ~ dl {
    text-align: center;
  }
  dt {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }
  dd {
    margin: 0 0 ${({ theme }) => theme.spacing(2)};
    font-size: ${({ theme }) => theme.fontSizes.title};
  }
  caption {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
    text-align: start;
  }
  table {
    margin-bottom: ${({ theme }) => theme.spacing(2)};
    border-collapse: collapse;
  }
  th,
  td {
    padding: ${({ theme }) => theme.spacing(1)} ${({ theme }) => theme.spacing(3)}
      ${({ theme }) => theme.spacing(1)} 0;
    text-align: start;
  }
`;

export const Speakers = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing(2)};
  ${Card} & {
    margin-top: ${({ theme }) => theme.spacing(3)};
    justify-content: center;
  }
`;

export const SkipButton = styled(Button)`
  align-self: center;
  color: ${({ theme }) => theme.colors.textMuted};
`;

export const Saved = styled.div`
  text-align: center;
`;
