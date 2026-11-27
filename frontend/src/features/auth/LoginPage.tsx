import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { FormError } from '../../components/FormError';
import { TextField } from '../../components/TextField';
import { LoginArt } from '../../illustrations';
import { AuthLayout } from './AuthLayout';
import { useLogin, useTwoFactorLogin } from './session';

export function LoginPage() {
  const { t } = useTranslation();
  const login = useLogin();
  const needsCode = login.data?.two_factor_required === true;

  return (
    <AuthLayout
      art={<LoginArt />}
      title={needsCode ? t('auth.codeTitle') : t('auth.welcome')}
      subtitle={needsCode ? undefined : t('auth.welcomeText')}
      footer={
        needsCode ? undefined : (
          <>
            {t('auth.noAccount')}{' '}
            <Link to="/register" className="font-semibold text-brand-light hover:text-white">
              {t('auth.signUp')}
            </Link>
          </>
        )
      }
    >
      {needsCode ? <CodeStep onStartOver={() => login.reset()} /> : <PasswordStep login={login} />}
    </AuthLayout>
  );
}

function PasswordStep({ login }: { login: ReturnType<typeof useLogin> }) {
  const { t } = useTranslation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (username && password) login.mutate({ username, password });
  };

  return (
    <form className="space-y-5" onSubmit={submit} noValidate>
      <TextField
        label={t('auth.username')}
        autoComplete="username"
        maxLength={30}
        value={username}
        onChange={(event) => setUsername(event.target.value)}
        error={submitted && !username ? t('auth.usernameRequired') : undefined}
      />
      <TextField
        label={t('auth.password')}
        type="password"
        autoComplete="current-password"
        maxLength={128}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={submitted && !password ? t('auth.passwordRequired') : undefined}
      />
      {login.isError && <FormError error={login.error} />}
      <Button type="submit" className="h-11 w-full" disabled={login.isPending}>
        {t('auth.signIn')}
      </Button>
    </form>
  );
}

function CodeStep({ onStartOver }: { onStartOver: () => void }) {
  const { t } = useTranslation();
  const verify = useTwoFactorLogin();
  const [code, setCode] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (code.trim()) verify.mutate(code.trim());
  };

  return (
    <form className="space-y-5" onSubmit={submit} noValidate>
      <TextField
        label={t('auth.code')}
        hint={t('auth.codeHint')}
        autoComplete="one-time-code"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={20}
        autoFocus
        value={code}
        onChange={(event) => setCode(event.target.value)}
        error={submitted && !code.trim() ? t('auth.codeRequired') : undefined}
      />
      {verify.isError && <FormError error={verify.error} />}
      <div className="space-y-2">
        <Button type="submit" className="h-11 w-full" disabled={verify.isPending}>
          {t('auth.verify')}
        </Button>
        <Button variant="ghost" className="w-full" onClick={onStartOver}>
          {t('auth.startOver')}
        </Button>
      </div>
    </form>
  );
}
