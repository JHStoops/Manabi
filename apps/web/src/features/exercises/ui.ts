import styled from '@emotion/styled';
import { wash } from '../../theme';
import { buttonStyle, fieldStyle, Input } from '../../ui';
import { KanaInput } from './KanaInput';

// Shared pieces of the exercise renderers. IF-03: every control is a native button (keyboard
// operable) with a tap target of at least 44 px.

/** The prompt's id: it names the answer's controls and describes the exercise (WCAG 1.3.1). */
export const PROMPT_ID = 'exercise-prompt';

/** The question: the screen's heading while an exercise is up. */
export const Prompt = styled.h1`
  margin: 0 0 ${({ theme }) => theme.spacing(5)};
  font-size: 1.5rem;
  font-weight: 600;
  line-height: 1.35;
  text-wrap: balance;
  color: ${({ theme }) => theme.colors.text};
`;

export const ChoiceButton = styled.button`
  ${({ theme }) => buttonStyle(theme, 'secondary')};
  min-height: 52px;
  font-size: 1.125rem;
  /* NFR-31: chosen shows as a thicker edge as well as the color. */
  &[aria-pressed='true'] {
    border-color: ${({ theme }) => theme.colors.primary};
    background: ${({ theme }) => wash(theme, theme.colors.primary)};
    box-shadow:
      inset 0 0 0 1px ${({ theme }) => theme.colors.primary},
      0 3px 0 ${({ theme }) => theme.colors.primary};
  }
`;

/** A typed-answer text field. */
export const Field = styled(Input)`
  width: 100%;
  min-height: 56px;
  font-size: 1.25rem;
`;
/** A typed-answer field with romaji-to-kana input (FR-142). */
export const KanaField = styled(KanaInput)`
  ${({ theme }) => fieldStyle(theme)};
  width: 100%;
  min-height: 56px;
  font-size: 1.25rem;
`;

/** A copy of `items` in random order (Fisher-Yates). */
export function shuffled<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
