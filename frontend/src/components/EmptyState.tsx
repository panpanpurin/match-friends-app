import type { ReactNode } from 'react';

interface Props {
  art?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ art, children, action }: Props) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-ink-700 px-6 py-10 text-center">
      {art && <div className="size-28">{art}</div>}
      <p className="max-w-sm text-sm text-ink-300">{children}</p>
      {action}
    </div>
  );
}
