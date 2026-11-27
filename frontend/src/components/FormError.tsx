import { errorMessage } from '../i18n/errorMessage';

export function FormError({ error }: { error: unknown }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-200"
    >
      {errorMessage(error)}
    </p>
  );
}
