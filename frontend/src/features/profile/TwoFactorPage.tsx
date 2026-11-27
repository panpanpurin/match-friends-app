import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { api, unwrap } from '../../api/client';
import { queryKeys } from '../../app/queryKeys';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { FormError } from '../../components/FormError';
import { PagePanel } from '../../components/PagePanel';
import { TextField } from '../../components/TextField';
import { PasswordArt } from '../../illustrations';
import { downloadText } from '../admin/downloadText';
import { useMe } from '../auth/session';
import { UsernameForManagers } from './UsernameForManagers';

export function TwoFactorPage() {
  const { t } = useTranslation();
  const me = useMe();
  // Shown once, right after they are created; kept here so a profile refresh keeps them.
  const [codes, setCodes] = useState<string[] | null>(null);

  let content: ReactNode;
  if (codes) content = <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />;
  else if (me.two_factor_enabled) content = <WhenOn onNewCodes={setCodes} />;
  else content = <Setup onEnabled={setCodes} />;

  return (
    <PagePanel
      title={t('twoFactor.title')}
      subtitle={t('twoFactor.subtitle')}
      art={<PasswordArt />}
      width="narrow"
    >
      <Card>{content}</Card>
    </PagePanel>
  );
}

function useRefreshMe() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: queryKeys.me });
}

function Setup({ onEnabled }: { onEnabled: (codes: string[]) => void }) {
  const { t } = useTranslation();
  const refreshMe = useRefreshMe();
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const start = useMutation({
    mutationFn: () => unwrap(api.POST('/api/me/two-factor/setup', { body: { password } })),
    meta: { inlineError: true },
  });
  const enable = useMutation({
    mutationFn: () => unwrap(api.POST('/api/me/two-factor/enable', { body: { code } })),
    meta: { inlineError: true },
    onSuccess: async ({ recovery_codes }) => {
      onEnabled(recovery_codes);
      toast.success(t('twoFactor.enabled'));
      await refreshMe();
    },
  });

  if (!start.data) {
    const submit = (event: FormEvent) => {
      event.preventDefault();
      if (password) start.mutate();
    };
    return (
      <form className="max-w-sm space-y-6" onSubmit={submit} noValidate>
        <p className="text-sm text-ink-300">{t('twoFactor.intro')}</p>
        <UsernameForManagers />
        <TextField
          label={t('password.current')}
          type="password"
          autoComplete="current-password"
          maxLength={128}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {start.isError && <FormError error={start.error} />}
        <Button type="submit" disabled={start.isPending || !password}>
          {t('twoFactor.start')}
        </Button>
      </form>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (code.trim()) enable.mutate();
  };
  return (
    <form className="max-w-sm space-y-6" onSubmit={submit} noValidate>
      <p className="text-sm text-ink-300">{t('twoFactor.scan')}</p>
      {/* An image, not inline markup, so the SVG cannot run anything. */}
      <img
        className="size-48 rounded-2xl bg-white p-1"
        alt={t('twoFactor.qrAlt')}
        src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(start.data.qr_svg)}`}
      />
      <div>
        <p className="text-sm font-semibold text-ink-300">{t('twoFactor.key')}</p>
        <code className="mt-1 block font-mono text-sm break-all select-all">
          {start.data.secret.match(/.{1,4}/g)?.join(' ')}
        </code>
      </div>
      <TextField
        label={t('twoFactor.appCode')}
        autoComplete="one-time-code"
        inputMode="numeric"
        maxLength={20}
        value={code}
        onChange={(event) => setCode(event.target.value)}
      />
      {enable.isError && <FormError error={enable.error} />}
      <Button type="submit" disabled={enable.isPending || !code.trim()}>
        {t('twoFactor.confirm')}
      </Button>
    </form>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="max-w-sm space-y-6">
      <h2 className="text-lg font-bold">{t('twoFactor.recoveryTitle')}</h2>
      <p className="text-sm text-ink-300">{t('twoFactor.recoveryText')}</p>
      <ul
        aria-label={t('twoFactor.recoveryTitle')}
        className="grid grid-cols-2 gap-2 rounded-xl border border-ink-700 bg-ink-950 p-4 font-mono text-sm tracking-wide"
      >
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex gap-3">
        <Button
          variant="secondary"
          onClick={() => downloadText(t('twoFactor.recoveryFile'), `${codes.join('\n')}\n`)}
        >
          {t('twoFactor.download')}
        </Button>
        <Button onClick={onDone}>{t('twoFactor.done')}</Button>
      </div>
    </div>
  );
}

function WhenOn({ onNewCodes }: { onNewCodes: (codes: string[]) => void }) {
  const { t } = useTranslation();
  const me = useMe();
  const refreshMe = useRefreshMe();
  const [newCodesCode, setNewCodesCode] = useState('');
  const [password, setPassword] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const regenerate = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/me/two-factor/recovery-codes', {
          body: { code: newCodesCode },
        }),
      ),
    meta: { inlineError: true },
    onSuccess: async ({ recovery_codes }) => {
      onNewCodes(recovery_codes);
      await refreshMe();
    },
  });
  const disable = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/me/two-factor/disable', {
          body: { password, code: disableCode },
        }),
      ),
    meta: { inlineError: true },
    onSuccess: async () => {
      toast.success(t('twoFactor.disabled'));
      await refreshMe();
    },
  });

  const submitRegenerate = (event: FormEvent) => {
    event.preventDefault();
    if (newCodesCode.trim()) regenerate.mutate();
  };
  const submitDisable = (event: FormEvent) => {
    event.preventDefault();
    if (password && disableCode.trim()) disable.mutate();
  };

  return (
    <div className="max-w-sm space-y-10">
      <p>
        <span className="font-bold">{t('twoFactor.on')}.</span>{' '}
        {t('twoFactor.recoveryLeft', { count: me.recovery_codes_left })}
      </p>
      <form
        className="space-y-4"
        onSubmit={submitRegenerate}
        noValidate
        aria-labelledby="new-codes-title"
      >
        <h2 id="new-codes-title" className="text-lg font-bold">
          {t('twoFactor.newCodes')}
        </h2>
        <p className="text-sm text-ink-400">{t('twoFactor.newCodesText')}</p>
        <TextField
          label={t('twoFactor.codeOrRecovery')}
          autoComplete="one-time-code"
          maxLength={20}
          value={newCodesCode}
          onChange={(event) => setNewCodesCode(event.target.value)}
        />
        {regenerate.isError && <FormError error={regenerate.error} />}
        <Button type="submit" disabled={regenerate.isPending || !newCodesCode.trim()}>
          {t('twoFactor.generate')}
        </Button>
      </form>
      <form
        className="space-y-4"
        onSubmit={submitDisable}
        noValidate
        aria-labelledby="disable-title"
      >
        <h2 id="disable-title" className="text-lg font-bold">
          {t('twoFactor.disable')}
        </h2>
        <UsernameForManagers />
        <TextField
          label={t('password.current')}
          type="password"
          autoComplete="current-password"
          maxLength={128}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <TextField
          label={t('twoFactor.codeOrRecovery')}
          autoComplete="one-time-code"
          maxLength={20}
          value={disableCode}
          onChange={(event) => setDisableCode(event.target.value)}
        />
        {disable.isError && <FormError error={disable.error} />}
        <Button
          type="submit"
          variant="danger"
          disabled={disable.isPending || !password || !disableCode.trim()}
        >
          {t('twoFactor.disable')}
        </Button>
      </form>
    </div>
  );
}
