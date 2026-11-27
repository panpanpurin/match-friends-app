import { MagnifyingGlassIcon } from '@heroicons/react/20/solid';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { inputClass } from './inputClass';

export function SearchBar({
  label,
  onSearch,
}: {
  label: string;
  onSearch: (text: string) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  return (
    <form
      role="search"
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(text.trim());
      }}
    >
      <div className="relative grow">
        <MagnifyingGlassIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-400"
        />
        <input
          type="search"
          aria-label={label}
          placeholder={label}
          maxLength={60}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className={`${inputClass} pl-10`}
        />
      </div>
      <Button type="submit" variant="secondary" className="h-11">
        {t('common.search')}
      </Button>
    </form>
  );
}
