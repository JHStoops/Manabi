import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import styled from '@emotion/styled';
import { ApiRequestError } from '@manabi/api-client';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Button } from '../../ui';

export const Card = styled.main`
  max-width: 420px;
  margin: 0 auto;
  padding: ${({ theme }) => theme.spacing(10)} ${({ theme }) => theme.spacing(4)};
`;

const Problem = styled.p`
  border-left: 4px solid ${({ theme }) => theme.colors.primary};
  padding-left: ${({ theme }) => theme.spacing(2)};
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

/** A form with one error line: `validate` returns a message to block the submit; `submit` may throw. */
export function Form(props: {
  submitLabel: string;
  validate: () => string | null;
  submit: () => Promise<void>;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const invalid = props.validate();
    setProblem(invalid);
    if (invalid) return;
    setBusy(true);
    try {
      await props.submit();
    } catch (err) {
      setProblem(apiErrorMessage(t, err));
      setBusy(false);
    }
    // No reset on success: the screen is replaced by a redirect.
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {problem && <Problem role="alert">{problem}</Problem>}
      {props.children}
      <Button type="submit" disabled={busy}>
        {props.submitLabel}
      </Button>
    </form>
  );
}
