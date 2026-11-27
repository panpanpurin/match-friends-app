import type { ComponentProps, ReactNode } from 'react';

export function Card({ className = '', ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={`rounded-2xl border border-ink-700/70 bg-ink-900/80 p-5 shadow-xl shadow-black/20 backdrop-blur-sm sm:p-6 ${className}`}
      {...props}
    />
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-4 text-base font-bold">{children}</h2>;
}
