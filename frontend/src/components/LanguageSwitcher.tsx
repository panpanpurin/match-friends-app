import { ChevronDownIcon, LanguageIcon } from '@heroicons/react/20/solid';
import { useTranslation } from 'react-i18next';
import { languages, setLanguage, type Language } from '../i18n';

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  return (
    <div className="relative flex items-center">
      <LanguageIcon
        aria-hidden="true"
        className="pointer-events-none absolute left-2.5 size-4 text-ink-400"
      />
      <select
        aria-label={t('common.language')}
        value={i18n.language}
        onChange={(event) => setLanguage(event.target.value as Language)}
        className="h-9 appearance-none rounded-xl border border-ink-700 bg-ink-900 pr-8 pl-8 text-sm font-medium text-ink-100 hover:border-ink-600 focus:border-brand-light focus:ring-4 focus:ring-brand/25 focus:outline-none"
      >
        {Object.entries(languages).map(([code, name]) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </select>
      <ChevronDownIcon
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 size-4 text-ink-400"
      />
    </div>
  );
}
