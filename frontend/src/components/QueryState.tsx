import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { isDenied } from '../api/errors';
import { errorMessage } from '../i18n/errorMessage';
import { Button } from './Button';
import { Loading } from './Loading';

/** What QueryState needs from a query; plain and infinite queries both fit. */
interface QueryLike<T> {
  data: T | undefined;
  error: unknown;
  isError: boolean;
  refetch: () => Promise<unknown>;
}

interface Props<T> {
  query: QueryLike<T>;
  children: (data: T) => ReactNode;
}

/**
 * Loading and error handling in one place. Keeps showing data if a refresh fails,
 * unless the user lost access to it.
 */
export function QueryState<T>({ query, children }: Props<T>) {
  const { t } = useTranslation();
  if (query.data !== undefined && !isDenied(query.error)) return children(query.data);
  if (query.isError) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center gap-4 rounded-2xl border border-red-400/20 bg-red-500/5 p-8 text-center"
      >
        <p className="text-sm text-red-200">{errorMessage(query.error)}</p>
        <Button variant="secondary" onClick={() => void query.refetch()}>
          {t('common.retry')}
        </Button>
      </div>
    );
  }
  return <Loading />;
}
