import { Navigate, Outlet, useLocation } from 'react-router';
import { QueryState } from '../components/QueryState';
import { MeContext, useMe, useSession } from '../features/auth/session';
import { NotFoundPage } from './NotFoundPage';

export function RequireUser() {
  const session = useSession();
  const location = useLocation();
  return (
    <QueryState query={session}>
      {(me) =>
        me ? (
          <MeContext value={me}>
            <Outlet />
          </MeContext>
        ) : (
          <Navigate to="/login" replace state={{ from: location.pathname }} />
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
