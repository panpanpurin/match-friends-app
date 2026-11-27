import type { ReactNode } from 'react';

interface Props {
  title: string;
  subtitle?: string;
  art: ReactNode;
  children: ReactNode;
  /** Wider pages for grids; forms stay narrow so lines are easy to read. */
  width?: 'narrow' | 'wide';
}

export function PagePanel({ title, subtitle, art, children, width = 'wide' }: Props) {
  return (
    <div
      className={`mx-auto flex w-full flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10 ${width === 'wide' ? 'max-w-5xl' : 'max-w-3xl'}`}
    >
      <header className="relative flex items-center gap-6 overflow-hidden rounded-3xl border border-ink-700/70 bg-linear-to-br from-ink-850 via-ink-900 to-ink-900 px-6 py-6 sm:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-brand/20 blur-3xl"
        />
        <div className="relative min-w-0 grow">
          <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
          {subtitle && (
            <p className="mt-2 max-w-lg text-sm text-ink-300 sm:text-base">{subtitle}</p>
          )}
        </div>
        <div className="relative hidden size-32 shrink-0 sm:block md:size-36">{art}</div>
      </header>
      {children}
    </div>
  );
}
