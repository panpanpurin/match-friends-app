import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { FormError } from '../../components/FormError';
import { TextField } from '../../components/TextField';
import { RegisterArt } from '../../illustrations';
import { AuthLayout } from './AuthLayout';
import { useRegister } from './session';
import { isValidPassword, isValidUsername } from './validation';

export function RegisterPage() {
  const { t } = useTranslation();
  const register = useRegister();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const usernameOk = isValidUsername(username);
  const passwordOk = isValidPassword(password);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (usernameOk && passwordOk) register.mutate({ username, password });
  };

  return (
    <AuthLayout
      art={<RegisterArt />}
      title={t('auth.signUpTitle')}
      subtitle={t('auth.signUpText')}
      footer={
        <Link to="/login" className="font-semibold text-brand-light hover:text-white">
          {t('auth.haveAccount')}
        </Link>
      }
    >
      <form className="space-y-5" onSubmit={submit} noValidate>
        <TextField
          label={t('auth.username')}
          hint={t('auth.usernameHint')}
          autoComplete="username"
          maxLength={30}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          error={submitted && !usernameOk ? t('auth.usernameInvalid') : undefined}
        />
        <TextField
          label={t('auth.password')}
          hint={t('auth.passwordHint')}
          type="password"
          autoComplete="new-password"
          maxLength={128}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={submitted && !passwordOk ? t('auth.passwordInvalid') : undefined}
        />
        {register.isError && <FormError error={register.error} />}
        <Button type="submit" className="h-11 w-full" disabled={register.isPending}>
          {t('auth.signUp')}
        </Button>
      </form>
    </AuthLayout>
  );
}
