import styled from '@emotion/styled';
import { buttonStyle, fieldStyle, Input } from '../../ui';
import { KanaInput } from './KanaInput';

// Shared pieces of the exercise renderers. IF-03: every control is a native button (keyboard
// operable) with a tap target of at least 44 px.

export const Prompt = styled.p`
  margin: 0 0 ${({ theme }) => theme.spacing(4)};
  font-size: ${({ theme }) => theme.fontSizes.title};
  color: ${({ theme }) => theme.colors.text};
`;

export const ChoiceButton = styled.button`
  ${({ theme }) => buttonStyle(theme, 'secondary')};
  display: inline-block;
  &[aria-pressed='true'] {
    border-color: ${({ theme }) => theme.colors.primary};
    font-weight: bold;
  }
`;

/** A typed-answer text field. */
export const Field = styled(Input)`
  width: 100%;
`;
/** A typed-answer field with romaji-to-kana input (FR-142). */
export const KanaField = styled(KanaInput)`
  ${({ theme }) => fieldStyle(theme)};
  width: 100%;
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
