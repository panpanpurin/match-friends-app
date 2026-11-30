import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { ApiError } from '../api/errors';
import type { Me } from '../api/types';
import { errorMessage } from '../i18n/errorMessage';
import { queryKeys } from './queryKeys';

declare module '@tanstack/react-query' {
  interface Register {
    // Set when the component shows the error itself instead of a toast.
    mutationMeta: { inlineError?: boolean };
  }
}

/** Signed out: the guards react to `me` being null, and the previous user's data is dropped. */
export function endSession(client: QueryClient, { signedOut = false } = {}): void {
  client.setQueryData<Me | null>(queryKeys.me, null);
  client.removeQueries({ predicate: (query) => query.queryKey[0] !== queryKeys.me[0] });
  if (signedOut) client.setQueryData(queryKeys.signedOut, true);
}

export function createQueryClient(): QueryClient {
  const endSessionIfExpired = (error: unknown) => {
    if (error instanceof ApiError && error.code === 'not_authenticated') endSession(client);
  };

  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: endSessionIfExpired }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _result, mutation) => {
        endSessionIfExpired(error);
        if (!mutation.meta?.inlineError) toast.error(errorMessage(error));
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        // Only connection and server failures are worth retrying.
        retry: (count, error) =>
          count < 2 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
      },
    },
  });
  return client;
}
