import { useId, type ComponentProps } from 'react';
import { inputClass } from './inputClass';

interface Props extends ComponentProps<'input'> {
  label: string;
  hint?: string;
  error?: string;
}

export function TextField({ label, hint, error, className = '', ...props }: Props) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink-300">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error !== undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        className={`${inputClass} ${className}`}
        {...props}
      />
      {note && (
        <p
          id={`${id}-note`}
          className={`mt-1.5 text-xs ${error ? 'text-red-300' : 'text-ink-400'}`}
        >
          {note}
        </p>
      )}
    </div>
  );
}
