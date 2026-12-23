import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import styled from '@emotion/styled';
import { ApiRequestError } from '@manabi/api-client';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { panel, wash } from '../../theme';
import { Button, FieldProblemContext, focusOnMount } from '../../ui';

const Screen = styled.main`
  display: grid;
  align-content: center;
  justify-items: center;
  gap: ${({ theme }) => theme.spacing(6)};
  min-height: 100dvh;
  padding: ${({ theme }) => theme.spacing(6)} ${({ theme }) => theme.spacing(4)};
`;

const Brand = styled.p`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(3)};
  margin: 0;
  font-size: 1.75rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  img {
    display: block;
    border-radius: ${({ theme }) => theme.radii.medium};
  }
`;

const Sheet = styled.div`
  ${({ theme }) => panel(theme)};
  width: 100%;
  max-width: 420px;
  padding: ${({ theme }) => theme.spacing(6)};
  h1 {
    margin: 0 0 ${({ theme }) => theme.spacing(5)};
    font-size: 1.75rem;
  }
  input,
  select {
    min-height: 52px;
  }
  form > button[type='submit'] {
    width: 100%;
    min-height: 52px;
    margin-top: ${({ theme }) => theme.spacing(2)};
  }
  > p:last-child {
    margin: ${({ theme }) => theme.spacing(4)} 0 0;
    text-align: center;
  }
`;

/** The signed-out screens and the ones a new account goes through: one sheet under the name. */
export function Card({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Screen>
      <Brand>
        <img src="/icon-192.png" alt={''} width="48" height="48" />
        {t('app.name')}
      </Brand>
      <Sheet>{children}</Sheet>
    </Screen>
  );
}

const Problem = styled.p`
  margin: 0 0 ${({ theme }) => theme.spacing(4)};
  padding: ${({ theme }) => theme.spacing(3)};
  border-radius: ${({ theme }) => theme.radii.small};
  background: ${({ theme }) => wash(theme, theme.colors.wrong, 12)};
`;

/**
 * The message for a failed request, from the i18n catalog by API error code (FR-243).
 * shortcut: validation_failed and conflict show the server's English message, which names the
 * exact rule (common password, name taken); upgrade when the API sends translatable codes.
 */
export function apiErrorMessage(t: TFunction, err: unknown): string {
  if (!(err instanceof ApiRequestError)) return t('errors.network');
  const details = err.details as { reason?: string } | undefined;
  if (err.code === 'unauthenticated' && details?.reason === 'account_disabled') {
    return t('errors.accountDisabled');
  }
  if (err.code === 'unauthenticated' && details?.reason === 'temporary_password_expired') {
    return t('errors.temporaryPasswordExpired');
  }
  if (err.code === 'validation_failed' || err.code === 'conflict') return err.message;
  return t(`errors.${err.code}`);
}

/** What a form's `validate` found wrong: the message, and the `name` of the field to put right. */
export interface FieldProblem {
  field: string;
  message: string;
}

/**
 * A form with one error line: `validate` returns a problem to block the submit; `submit` may throw.
 * WCAG 3.3.1: the field at fault is marked, described by the message and given the focus.
 */
export function Form(props: {
  submitLabel: string;
  validate: () => FieldProblem | null;
  submit: () => Promise<void>;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState<{ field: string | null; message: string } | null>(null);
  const messageId = useId();
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const invalid = props.validate();
    setProblem(invalid);
    if (invalid) {
      const field = event.currentTarget.elements.namedItem(invalid.field);
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    setBusy(true);
    try {
      await props.submit();
    } catch (err) {
      setProblem({ field: null, message: apiErrorMessage(t, err) });
      setBusy(false);
    }
    // No reset on success: the screen is replaced by a redirect.
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {problem && (
        <Problem role="alert" id={messageId}>
          {problem.message}
        </Problem>
      )}
      <FieldProblemContext.Provider
        value={problem?.field ? { field: problem.field, messageId } : null}
      >
        {props.children}
      </FieldProblemContext.Provider>
      {/* aria-disabled, not disabled: the focus stays on it if the request fails. */}
      <Button type="submit" aria-disabled={busy}>
        {props.submitLabel}
      </Button>
    </form>
  );
}

/** What a sent form came to, in its place. It takes the focus the form's button had. */
export function Outcome({ children }: { children: ReactNode }) {
  return (
    <p ref={focusOnMount} tabIndex={-1}>
      {children}
    </p>
  );
}
