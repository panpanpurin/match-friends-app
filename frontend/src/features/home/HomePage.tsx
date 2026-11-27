import {
  ArrowRightIcon,
  ChatBubbleLeftRightIcon,
  SparklesIcon,
  UserGroupIcon,
} from '@heroicons/react/20/solid';
import type { ComponentType, SVGProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { buttonClass } from '../../components/buttonClass';
import { HomeArt } from '../../illustrations';
import { useMe } from '../auth/session';

interface Shortcut {
  to: string;
  title: string;
  text: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  tint: string;
}

export function HomePage() {
  const { t } = useTranslation();
  const me = useMe();
  const shortcuts: Shortcut[] = [
    {
      to: '/matches/people',
      title: t('nav.matches'),
      text: t('home.matchesText'),
      icon: SparklesIcon,
      tint: 'bg-fun-pink/15 text-fun-pink',
    },
    {
      to: '/matches/groups',
      title: t('nav.groupMatches'),
      text: t('home.groupMatchesText'),
      icon: UserGroupIcon,
      tint: 'bg-fun-blue/15 text-fun-blue',
    },
    {
      to: '/chat',
      title: t('nav.chat'),
      text: t('home.chatText'),
      icon: ChatBubbleLeftRightIcon,
      tint: 'bg-fun-green/15 text-fun-green',
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <section className="relative overflow-hidden rounded-[2rem] border border-ink-700/70 bg-linear-to-br from-ink-850 via-ink-900 to-ink-950 px-6 py-10 sm:px-12 lg:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-0 size-[34rem] translate-x-1/4 -translate-y-1/2 rounded-full bg-brand/30 blur-[110px]"
        />
        <div className="relative flex flex-col items-center gap-10 lg:flex-row">
          <div className="max-w-xl text-center lg:text-left">
            <h1 className="text-4xl leading-[1.1] font-extrabold sm:text-5xl">{t('home.title')}</h1>
            <p className="mt-5 text-lg leading-relaxed text-ink-300">{t('home.text')}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
              <Link to="/people" className={`${buttonClass('primary')} h-12 px-6 text-base`}>
                {t('home.findPeople')}
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
              <Link to="/groups" className={`${buttonClass('secondary')} h-12 px-6 text-base`}>
                {t('home.findGroups')}
              </Link>
            </div>
          </div>
          <div className="mx-auto size-72 shrink-0 sm:size-96 lg:mr-0">
            <HomeArt />
          </div>
        </div>
      </section>

      {me.preferences.length === 0 && (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-fun-yellow/30 bg-fun-yellow/10 px-5 py-4 sm:flex-row">
          <SparklesIcon className="size-6 shrink-0 text-fun-yellow" aria-hidden="true" />
          <p className="grow text-center text-sm font-medium text-ink-100 sm:text-left">
            {t('home.noPreferences')}
          </p>
          <Link to="/preferences" className={buttonClass('secondary', 'sm')}>
            {t('nav.preferences')}
          </Link>
        </div>
      )}

      <ul className="grid gap-4 sm:grid-cols-3">
        {shortcuts.map(({ to, title, text, icon: Icon, tint }) => (
          <li key={to}>
            <Link
              to={to}
              className="group flex h-full flex-col gap-3 rounded-2xl border border-ink-700/70 bg-ink-900/70 p-5 transition-colors hover:border-ink-600 hover:bg-ink-850"
            >
              <span className={`flex size-10 items-center justify-center rounded-xl ${tint}`}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="flex items-center gap-1.5 font-bold text-white">
                {title}
                <ArrowRightIcon
                  className="size-4 text-ink-400 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
              <span className="text-sm text-ink-300">{text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
