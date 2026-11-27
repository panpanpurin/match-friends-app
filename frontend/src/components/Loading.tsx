import { useTranslation } from 'react-i18next';

export function Loading() {
  const { t } = useTranslation();
  return (
    <p role="status" className="flex items-center justify-center gap-3 p-10 text-sm text-ink-400">
      <span
        aria-hidden="true"
        className="size-4 animate-spin rounded-full border-2 border-ink-600 border-t-brand-light"
      />
      {t('common.loading')}
    </p>
  );
}
