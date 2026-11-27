import { useMe } from '../auth/session';

/** Lets password managers know which account a password form belongs to. */
export function UsernameForManagers() {
  const me = useMe();
  return <input type="text" autoComplete="username" value={me.username} readOnly hidden />;
}
