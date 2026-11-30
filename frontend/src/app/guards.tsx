import { useQueryClient } from '@tanstack/react-query';
import { Navigate, Outlet, useLocation } from 'react-router';
import { QueryState } from '../components/QueryState';
import { MeContext, useMe, useSession } from '../features/auth/session';
import { NotFoundPage } from './NotFoundPage';
import { queryKeys } from './queryKeys';

export function RequireUser() {
  const session = useSession();
  const location = useLocation();
  const client = useQueryClient();
  return (
    <QueryState query={session}>
      {(me) =>
        me ? (
          <MeContext value={me}>
            <Outlet />
          </MeContext>
        ) : (
          <Navigate
            to="/login"
            replace
            // After a sign-out the next person should start at home, not on this user's page.
            state={client.getQueryData(queryKeys.signedOut) ? null : { from: location.pathname }}
          />
        )
      }
    </QueryState>
  );
}

export function GuestOnly() {
  const session = useSession();
  const location = useLocation();
  const from: unknown = location.state?.from;
  return (
    <QueryState query={session}>
      {(me) => (me ? <Navigate to={typeof from === 'string' ? from : '/'} replace /> : <Outlet />)}
    </QueryState>
  );
}

/** Hides the page only; the API enforces the permission. */
export function RequireAdmin() {
  return useMe().is_admin ? <Outlet /> : <NotFoundPage />;
}
