import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import logo from '../../assets/atlax.png';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';

interface Props {
  art: ReactNode;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({ art, title, subtitle, children, footer }: Props) {
  const { t } = useTranslation();
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(0,34rem)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-ink-700/60 bg-linear-to-br from-ink-850 via-ink-900 to-ink-950 p-12 lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/3 left-1/2 size-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/25 blur-[120px]"
        />
        <img className="relative h-9 w-fit" src={logo} alt="" />
        <div className="relative mx-auto size-[min(30rem,60vh)]">{art}</div>
        <p className="relative max-w-md text-2xl leading-snug font-bold text-white">
          {t('auth.tagline')}
        </p>
      </aside>

      <main className="relative flex flex-col px-6 py-6 sm:px-12">
        <div className="flex items-center justify-between">
          <img className="h-7 w-auto lg:invisible" src={logo} alt="Atlax" />
          <LanguageSwitcher />
        </div>
        <div className="mx-auto flex w-full max-w-sm grow flex-col justify-center py-10">
          <h1 className="text-3xl font-extrabold">{title}</h1>
          {subtitle && <p className="mt-2 text-ink-300">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-ink-400">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
