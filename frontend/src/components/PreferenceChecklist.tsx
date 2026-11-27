import { CheckIcon } from '@heroicons/react/16/solid';
import type { Preference } from '../api/types';

interface Props {
  options: Preference[];
  selected: ReadonlySet<number>;
  onChange: (selected: ReadonlySet<number>) => void;
}

/** Real checkboxes, drawn as chips that light up when chosen. */
export function PreferenceChecklist({ options, selected, onChange }: Props) {
  const toggle = (id: number) => {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    onChange(next);
  };

  return (
    <ul className="flex flex-wrap gap-2.5">
      {options.map((option) => (
        <li key={option.id}>
          <label className="flex items-center gap-2.5 rounded-full border border-ink-700 bg-ink-850 py-2 pr-4 pl-2.5 text-sm font-semibold text-ink-300 transition-colors select-none hover:border-ink-600 hover:text-white has-checked:border-brand-light/60 has-checked:bg-brand/20 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-light">
            <span className="relative flex size-5 items-center justify-center">
              <input
                type="checkbox"
                className="peer size-5 appearance-none rounded-full border-2 border-ink-600 bg-ink-900 transition-colors checked:border-brand checked:bg-brand focus:outline-none"
                checked={selected.has(option.id)}
                onChange={() => toggle(option.id)}
              />
              <CheckIcon
                aria-hidden="true"
                className="pointer-events-none absolute size-3.5 text-white opacity-0 peer-checked:opacity-100"
              />
            </span>
            {option.name}
          </label>
        </li>
      ))}
    </ul>
  );
}
