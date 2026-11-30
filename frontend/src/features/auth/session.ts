import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext } from 'react';
import { api, unwrap } from '../../api/client';
import { ApiError } from '../../api/errors';
import type { Me } from '../../api/types';
import { endSession } from '../../app/queryClient';
import { queryKeys } from '../../app/queryKeys';

export interface Credentials {
  username: string;
  password: string;
}

async function fetchSession(): Promise<Me | null> {
  try {
    return await unwrap(api.GET('/api/me'));
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

/** The signed-in user, or null for a guest. */
export function useSession() {
  return useQuery({ queryKey: queryKeys.me, queryFn: fetchSession });
}

/** Filled by the RequireUser guard, so pages never render without a user. */
export const MeContext = createContext<Me | null>(null);

/** The signed-in user, for pages behind the RequireUser guard. */
export function useMe(): Me {
  const me = useContext(MeContext);
  if (!me) throw new Error('useMe must be used behind RequireUser');
  return me;
}

function useStartSession<T, R>(
  request: (input: T) => Promise<R>,
  signedIn: (result: R) => boolean = () => true,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: request,
    meta: { inlineError: true },
    onSuccess: async (result) => {
      if (!signedIn(result)) return;
      client.removeQueries({ queryKey: queryKeys.signedOut });
      await client.invalidateQueries({ queryKey: queryKeys.me });
    },
  });
}

/** With two-step login on, the result asks for the code and nobody is signed in yet. */
export function useLogin() {
  return useStartSession(
    (body: Credentials) => unwrap(api.POST('/api/auth/login', { body })),
    (result) => !result.two_factor_required,
  );
}

export function useTwoFactorLogin() {
  return useStartSession((code: string) =>
    unwrap(api.POST('/api/auth/login/two-factor', { body: { code } })),
  );
}

export function useRegister() {
  return useStartSession((body: Credentials) => unwrap(api.POST('/api/auth/register', { body })));
}

/** Ends every other session; the server gives this browser a fresh cookie. */
export function useLogoutOthers() {
  return useMutation({
    mutationFn: () => unwrap(api.POST('/api/auth/logout-others')),
    // The profile page shows the error itself, so no toast as well.
    meta: { inlineError: true },
  });
}

/** The guard then sends the browser to the login page, and the next sign-in starts at home. */
export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/api/auth/logout')),
    onSuccess: () => endSession(client, { signedOut: true }),
  });
}
