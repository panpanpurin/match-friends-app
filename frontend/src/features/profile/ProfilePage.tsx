import { ComputerDesktopIcon, KeyIcon, ShieldCheckIcon } from '@heroicons/react/20/solid';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'react-toastify';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { buttonClass } from '../../components/buttonClass';
import { Card, SectionTitle } from '../../components/Card';
import { FormError } from '../../components/FormError';
import { PagePanel } from '../../components/PagePanel';
import { ProfileArt } from '../../illustrations';
import { useLogoutOthers, useMe } from '../auth/session';
import { useSetBlocked } from '../people/relationships';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="gap-4 py-3 sm:flex">
      <dt className="shrink-0 text-sm font-semibold text-ink-400 sm:w-36">{label}</dt>
      <dd className="mt-1 min-w-0 text-sm wrap-anywhere text-ink-100 sm:mt-0">{children}</dd>
    </div>
  );
}

function Chips({ names, empty }: { names: string[]; empty: string }) {
  if (names.length === 0) return <span className="text-ink-400">{empty}</span>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {names.map((name) => (
        <li key={name} className="rounded-full bg-ink-800 px-2.5 py-0.5 text-xs font-medium">
          {name}
        </li>
      ))}
    </ul>
  );
}

export function ProfilePage() {
  const { t } = useTranslation();
  const me = useMe();
  const setBlocked = useSetBlocked();
  const logoutOthers = useLogoutOthers();
  const none = t('common.none');

  return (
    <PagePanel
      title={t('profile.title')}
      subtitle={t('profile.subtitle')}
      art={<ProfileArt />}
      width="narrow"
    >
      <Card>
        <div className="flex items-center gap-4 border-b border-ink-700/60 pb-5">
          <Avatar name={me.username} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-xl font-extrabold text-white">{me.username}</p>
            <p className="text-sm text-ink-400">
              {t('profile.id')} {me.id}
            </p>
          </div>
        </div>
        <dl className="divide-y divide-ink-700/60">
          <Row label={t('profile.preferences')}>
            <Chips names={me.preferences.map((p) => p.name)} empty={none} />
          </Row>
          <Row label={t('profile.friends')}>
            <Chips names={me.friends.map((f) => f.username)} empty={none} />
          </Row>
          <Row label={t('profile.groups')}>
            <Chips names={me.groups.map((g) => g.name)} empty={none} />
          </Row>
          <Row label={t('profile.blocked')}>
            {me.blocked.length === 0 && <span className="text-ink-400">{none}</span>}
            <ul className="flex flex-wrap gap-2">
              {me.blocked.map((user) => (
                <li key={user.id}>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={setBlocked.isPending}
                    onClick={() => setBlocked.mutate({ userId: user.id, blocked: false })}
                  >
                    {t('profile.unblock', { name: user.username })}
                  </Button>
                </li>
              ))}
            </ul>
          </Row>
        </dl>
        <div className="mt-4 flex justify-end">
          <Link to="/preferences" className={buttonClass('secondary', 'sm')}>
            {t('nav.preferences')}
          </Link>
        </div>
      </Card>

      <Card>
        <SectionTitle>{t('profile.security')}</SectionTitle>
        <ul className="divide-y divide-ink-700/60">
          <li className="flex flex-wrap items-center gap-3 py-3">
            <ShieldCheckIcon className="size-5 text-fun-green" aria-hidden="true" />
            <span className="grow text-sm font-semibold">{t('profile.twoFactor')}</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                me.two_factor_enabled ? 'bg-fun-green/15 text-fun-green' : 'bg-ink-800 text-ink-400'
              }`}
            >
              {me.two_factor_enabled ? t('twoFactor.on') : t('twoFactor.off')}
            </span>
            <Link to="/profile/two-factor" className={buttonClass('secondary', 'sm')}>
              {t('common.manage')}
            </Link>
          </li>
          <li className="flex flex-wrap items-center gap-3 py-3">
            <KeyIcon className="size-5 text-fun-yellow" aria-hidden="true" />
            <span className="grow text-sm font-semibold">{t('auth.password')}</span>
            <Link to="/profile/password" className={buttonClass('secondary', 'sm')}>
              {t('password.submit')}
            </Link>
          </li>
          <li className="flex flex-wrap items-center gap-3 py-3">
            <ComputerDesktopIcon className="size-5 text-fun-pink" aria-hidden="true" />
            <span className="grow text-sm font-semibold">{t('profile.otherDevices')}</span>
            <Button
              variant="secondary"
              size="sm"
              disabled={logoutOthers.isPending}
              onClick={() =>
                logoutOthers.mutate(undefined, {
                  onSuccess: () => toast.success(t('profile.signedOutOthers')),
                })
              }
            >
              {t('profile.signOutOthers')}
            </Button>
          </li>
        </ul>
        {logoutOthers.isError && <FormError error={logoutOthers.error} />}
      </Card>
    </PagePanel>
  );
}
