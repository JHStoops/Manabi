import { css } from '@emotion/react';
import type { Theme } from '@emotion/react';
import styled from '@emotion/styled';
import { createContext, useContext, useId } from 'react';
import type { ComponentProps } from 'react';
import { fieldEdge, pressable, primaryLedge, tapTarget, wash, well } from '../theme';

// Shared buttons and form fields (SDD section 9). IF-03: 44 px tap targets and a visible focus;
// NFR-30: contrast in every theme; Product Spec section 10: buttons that press down.

export type ButtonVariant = 'primary' | 'secondary' | 'quiet';

/** The look of a button. Exported so other elements (a ChoiceButton) can build on it. */
export const buttonStyle = (theme: Theme, variant: ButtonVariant = 'primary') => css`
  ${tapTarget(theme)};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${theme.spacing(2)};
  padding: ${theme.spacing(2)} ${theme.spacing(5)};
  font-size: ${theme.fontSizes.body};
  line-height: 1.25;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
  svg {
    flex: none;
  }
  ${
    variant === 'primary' &&
    css`
      ${pressable(primaryLedge(theme))};
      border: 0;
      border-radius: ${theme.radii.medium};
      background: ${theme.colors.primary};
      color: ${theme.colors.primaryText};
      font-weight: 600;
      @media (hover: hover) {
        &:hover:not(:disabled):not([aria-disabled='true']) {
          background: color-mix(in srgb, ${theme.colors.primary} 92%, #000);
        }
      }
    `
  }
  ${
    variant === 'secondary' &&
    css`
      ${pressable(theme.colors.border)};
      padding: ${theme.spacing(2)} ${theme.spacing(4)};
      border: 1px solid ${theme.colors.border};
      border-radius: ${theme.radii.medium};
      background: ${theme.colors.surface};
      color: ${theme.colors.text};
      font-weight: 500;
      @media (hover: hover) {
        &:hover:not(:disabled):not([aria-disabled='true']) {
          border-color: ${fieldEdge(theme)};
        }
      }
    `
  }
  ${
    variant === 'quiet' &&
    css`
      padding: ${theme.spacing(2)} ${theme.spacing(3)};
      border: 0;
      border-radius: ${theme.radii.small};
      background: none;
      box-shadow: none;
      color: ${theme.colors.primary};
      font-weight: 600;
      @media (hover: hover) {
        &:hover:not(:disabled):not([aria-disabled='true']) {
          background: ${wash(theme, theme.colors.primary)};
        }
      }
    `
  }
  /* Off is a flat gray, so it never looks like a paler version of on. */
  &:disabled,
  &[aria-disabled='true'] {
    cursor: default;
    box-shadow: none;
    background: ${variant === 'quiet' ? 'none' : well(theme)};
    border-color: transparent;
    color: ${theme.colors.textMuted};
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
  border: 1px solid ${fieldEdge(theme)};
  border-radius: ${theme.radii.small};
  background: ${theme.colors.surface};
  color: ${theme.colors.text};
  font-size: ${theme.fontSizes.body};
  &[aria-invalid='true'] {
    border: 2px solid ${theme.colors.wrong};
  }
`;

export const Input = styled.input(({ theme }) => fieldStyle(theme));
export const Select = styled.select(({ theme }) => fieldStyle(theme));
export const Textarea = styled.textarea(({ theme }) => fieldStyle(theme));

const FieldLabel = styled.label`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing(1)};
  margin-bottom: ${({ theme }) => theme.spacing(4)};
  font-size: ${({ theme }) => theme.fontSizes.small};
  font-weight: 500;
  color: ${({ theme }) => theme.colors.textMuted};
  input {
    font-weight: 400;
  }
`;

const Hint = styled.p`
  margin: -${({ theme }) => theme.spacing(3)} 0 ${({ theme }) => theme.spacing(4)};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizes.small};
`;

/** WCAG 3.3.1: the field a form's message is about, by its `name`, and the message's id. */
export const FieldProblemContext = createContext<{ field: string; messageId: string } | null>(null);

/** A labeled text input; `hint` says what it takes before anything goes wrong (WCAG 3.3.2). */
export function Field({
  label,
  hint,
  ...input
}: ComponentProps<typeof Input> & { label: string; hint?: string }) {
  const hintId = useId();
  const problem = useContext(FieldProblemContext);
  const wrong = problem !== null && problem.field === input.name;
  const described = [wrong && problem.messageId, hint && hintId].filter(Boolean).join(' ');
  return (
    <>
      <FieldLabel>
        {label}
        <Input
          aria-invalid={wrong || undefined}
          aria-describedby={described || undefined}
          {...input}
        />
      </FieldLabel>
      {hint && <Hint id={hintId}>{hint}</Hint>}
    </>
  );
}

/** Two or three choices of which one is on: buttons with `aria-pressed` in one shared well. */
export const Segmented = styled.div`
  display: inline-flex;
  max-width: 100%;
  padding: 3px;
  border-radius: ${({ theme }) => theme.radii.medium};
  background: ${({ theme }) => well(theme)};
  && > button {
    ${({ theme }) => tapTarget(theme)};
    padding: 0 ${({ theme }) => theme.spacing(4)};
    border: 0;
    border-radius: ${({ theme }) => theme.radii.small};
    background: none;
    box-shadow: none;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
    font-weight: 500;
    transform: none;
    cursor: pointer;
    /* NFR-31: the chosen one is raised and heavier, not only another color. */
    &[aria-pressed='true'] {
      background: ${({ theme }) => theme.colors.surface};
      box-shadow: 0 1px 3px rgb(0 0 0 / 18%);
      color: ${({ theme }) => theme.colors.text};
      font-weight: 600;
    }
  }
`;

export const Table = styled.table`
  border-collapse: collapse;
  width: 100%;
  /* Phones scroll the table sideways (the caller's wrapper) instead of crushing its columns. */
  min-width: 40rem;

  th,
  td {
    text-align: left;
    padding: ${({ theme }) => theme.spacing(3)} ${({ theme }) => theme.spacing(2)};
    vertical-align: middle;
    border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  }
  th {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
    font-weight: 500;
  }
`;
