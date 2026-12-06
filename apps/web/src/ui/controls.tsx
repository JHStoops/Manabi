import { css } from '@emotion/react';
import type { Theme } from '@emotion/react';
import styled from '@emotion/styled';
import type { ComponentProps } from 'react';
import { pressable, primaryLedge, tapTarget } from '../theme';

// Shared buttons and form fields (SDD section 9). IF-03: 44 px tap targets and a visible focus;
// NFR-30: contrast in every theme; Product Spec section 10: chunky buttons that press down.

export type ButtonVariant = 'primary' | 'secondary' | 'quiet';

/** The look of a button. Exported so other elements (a ChoiceButton) can build on it. */
export const buttonStyle = (theme: Theme, variant: ButtonVariant = 'primary') => css`
  ${tapTarget(theme)};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: ${theme.spacing(2)} ${theme.spacing(4)};
  font-size: ${theme.fontSizes.body};
  text-decoration: none;
  cursor: pointer;
  ${
    variant === 'primary' &&
    css`
      ${pressable(primaryLedge(theme))};
      border: 0;
      border-radius: ${theme.radii.medium};
      background: ${theme.colors.primary};
      color: ${theme.colors.primaryText};
      font-weight: 700;
    `
  }
  ${
    variant === 'secondary' &&
    css`
      ${pressable(theme.colors.border)};
      border: 2px solid ${theme.colors.border};
      border-radius: ${theme.radii.small};
      background: ${theme.colors.surface};
      color: ${theme.colors.text};
      font-weight: 600;
    `
  }
  ${
    variant === 'quiet' &&
    css`
      border: 0;
      background: none;
      box-shadow: none;
      color: ${theme.colors.primary};
      text-decoration: underline;
    `
  }
  &:disabled,
  &[aria-disabled='true'] {
    cursor: default;
    opacity: 0.6;
  }
`;

/** `variant` styles the button and never reaches the DOM. */
export const Button = styled('button', {
  shouldForwardProp: (prop) => prop !== 'variant',
})<{ variant?: ButtonVariant }>(({ theme, variant }) => buttonStyle(theme, variant));

export const fieldStyle = (theme: Theme) => css`
  ${tapTarget(theme)};
  padding: ${theme.spacing(2)} ${theme.spacing(3)};
  /* NFR-30: the field edge needs 3:1 against the page. */
  border: 2px solid ${theme.colors.textMuted};
  border-radius: ${theme.radii.small};
  background: ${theme.colors.surface};
  color: ${theme.colors.text};
  font-size: ${theme.fontSizes.body};
`;

export const Input = styled.input(({ theme }) => fieldStyle(theme));
export const Select = styled.select(({ theme }) => fieldStyle(theme));
export const Textarea = styled.textarea(({ theme }) => fieldStyle(theme));

const FieldLabel = styled.label`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing(1)};
  margin-bottom: ${({ theme }) => theme.spacing(3)};
  font-size: ${({ theme }) => theme.fontSizes.small};
  color: ${({ theme }) => theme.colors.textMuted};
`;

/** A labeled text input. */
export function Field({ label, ...input }: ComponentProps<typeof Input> & { label: string }) {
  return (
    <FieldLabel>
      {label}
      <Input {...input} />
    </FieldLabel>
  );
}

export const Table = styled.table`
  border-collapse: collapse;
  width: 100%;
  /* Phones scroll the table sideways (the caller's wrapper) instead of crushing its columns. */
  min-width: 40rem;

  th,
  td {
    text-align: left;
    padding: ${({ theme }) => theme.spacing(2)};
    vertical-align: middle;
    border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  }
`;
