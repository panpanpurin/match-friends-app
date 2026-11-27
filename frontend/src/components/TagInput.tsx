import { PlusIcon, XMarkIcon } from '@heroicons/react/20/solid';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { inputClass } from './inputClass';

interface Props {
  label: string;
  tags: string[];
  maxLength: number;
  onChange: (tags: string[]) => void;
}

export function TagInput({ label, tags, maxLength, onChange }: Props) {
  const { t } = useTranslation();
  const [text, setText] = useState('');

  const add = () => {
    const name = text.trim();
    const exists = tags.some((tag) => tag.toLowerCase() === name.toLowerCase());
    if (name && !exists) onChange([...tags, name]);
    setText('');
  };

  return (
    <div>
      <ul className="mb-4 flex flex-wrap gap-2">
        {tags.map((tag) => (
          <li
            key={tag}
            className="flex items-center gap-1 rounded-full border border-brand-light/30 bg-brand/15 py-1 pr-1.5 pl-3 text-sm font-medium text-ink-100"
          >
            {tag}
            <button
              type="button"
              aria-label={t('admin.remove', { name: tag })}
              className="rounded-full p-0.5 text-ink-300 hover:bg-white/10 hover:text-white"
              onClick={() => onChange(tags.filter((other) => other !== tag))}
            >
              <XMarkIcon className="size-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <input
          aria-label={label}
          placeholder={label}
          maxLength={maxLength}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className={inputClass}
        />
        <Button type="submit" variant="secondary" className="h-11">
          <PlusIcon className="size-4" aria-hidden="true" />
          {t('admin.add')}
        </Button>
      </form>
    </div>
  );
}
