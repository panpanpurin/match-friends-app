import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { toast } from 'react-toastify';
import { api, unwrap } from '../../api/client';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { PagePanel } from '../../components/PagePanel';
import { FormError } from '../../components/FormError';
import { TextField } from '../../components/TextField';
import { PasswordArt } from '../../illustrations';
import { isValidPassword } from '../auth/validation';
import { UsernameForManagers } from './UsernameForManagers';

export function PasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const change = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/api/me/password', { body: { current_password: current, new_password: next } }),
      ),
    meta: { inlineError: true },
    onSuccess: () => {
      toast.success(t('password.changed'));
      void navigate('/profile');
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (current && isValidPassword(next)) change.mutate();
  };

  return (
    <PagePanel
      title={t('password.title')}
      subtitle={t('password.subtitle')}
      art={<PasswordArt />}
      width="narrow"
    >
      <Card>
        <form className="max-w-sm space-y-5" onSubmit={submit} noValidate>
          <UsernameForManagers />
          <TextField
            label={t('password.current')}
            type="password"
            autoComplete="current-password"
            maxLength={128}
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
            error={submitted && !current ? t('auth.passwordRequired') : undefined}
          />
          <TextField
            label={t('password.new')}
            hint={t('auth.passwordHint')}
            type="password"
            autoComplete="new-password"
            maxLength={128}
            value={next}
            onChange={(event) => setNext(event.target.value)}
            error={submitted && !isValidPassword(next) ? t('auth.passwordInvalid') : undefined}
          />
          {change.isError && <FormError error={change.error} />}
          <Button type="submit" disabled={change.isPending}>
            {t('password.submit')}
          </Button>
        </form>
      </Card>
    </PagePanel>
  );
}
