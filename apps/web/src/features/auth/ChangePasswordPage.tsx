import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MIN_PASSWORD_LENGTH } from '@manabi/core';
import { useApi, useSession, useSessionDispatch } from '../../state/session';
import { Card, Form } from './ui';
import { Field } from '../../ui';
import SignOutButton from './SignOutButton';
import { PageTitle } from '../../state/pageTitle';

// FR-005: a session on a temporary password lands here and can reach nothing else.
// FR-007: the Profile tab links here too, and returns there afterwards.
export default function ChangePasswordPage() {
  const { t } = useTranslation();
  const api = useApi();
  const dispatch = useSessionDispatch();
  const navigate = useNavigate();
  const forced = useSession().user?.mustChangePassword ?? false;
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');

  return (
    <Card>
      <PageTitle title={t('changePassword.title')} />
      <h1>{t('changePassword.title')}</h1>
      {forced && <p>{t('changePassword.intro')}</p>}
      <Form
        submitLabel={t('changePassword.submit')}
        validate={() => {
          if (!current) return { field: 'current', message: t('changePassword.noCurrent') };
          if (next.length < MIN_PASSWORD_LENGTH) {
            return {
              field: 'password',
              message: t('field.passwordTooShort', { min: MIN_PASSWORD_LENGTH }),
            };
          }
          return next === confirm
            ? null
            : { field: 'confirm', message: t('field.passwordMismatch') };
        }}
        submit={async () => {
          const { user } = await api.POST('/api/v1/auth/change-password', {
            body: { currentPassword: current, newPassword: next },
          });
          dispatch({ type: 'signedIn', user });
          navigate(forced ? '/learn' : '/profile', { replace: true });
        }}
      >
        <Field
          label={t('changePassword.current')}
          name="current"
          required
          type="password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          autoComplete="current-password"
        />
        <Field
          label={t('changePassword.new')}
          name="password"
          required
          hint={t('field.passwordHint', { min: MIN_PASSWORD_LENGTH })}
          type="password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          autoComplete="new-password"
        />
        <Field
          label={t('field.confirmPassword')}
          name="confirm"
          required
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
        />
      </Form>
      <p>
        <SignOutButton />
      </p>
    </Card>
  );
}
