import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { api, unwrap } from '../../api/client';
import type { AdminUser } from '../../api/types';
import { queryKeys } from '../../app/queryKeys';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Pagination } from '../../components/Pagination';
import { QueryState } from '../../components/QueryState';
import { SearchBar } from '../../components/SearchBar';
import { useMe } from '../auth/session';

const PAGE_SIZE = 5;

function Badge({ children }: { children: string }) {
  return (
    <span className="rounded-full border border-ink-700 bg-ink-850 px-2 py-0.5 text-[11px] font-semibold text-ink-300">
      {children}
    </span>
  );
}

export function UserManager() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const me = useMe();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const users = useQuery({
    queryKey: [...queryKeys.adminUsers, search, page],
    queryFn: () =>
      unwrap(
        api.GET('/api/admin/users', {
          params: { query: { search, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE } },
        }),
      ),
    placeholderData: keepPreviousData,
  });
  const remove = useMutation({
    mutationFn: (user: AdminUser) =>
      unwrap(api.DELETE('/api/users/{user_id}', { params: { path: { user_id: user.id } } })),
    onSuccess: async (_, user) => {
      toast.success(t('admin.userDeleted', { name: user.username }));
      setConfirmingId(null);
      if (users.data?.items.length === 1 && page > 1) setPage(page - 1);
      client.removeQueries({ queryKey: queryKeys.conversation(user.id) });
      // Their friendships, memberships and messages are gone too.
      await Promise.all(
        [
          queryKeys.adminUsers,
          queryKeys.me,
          queryKeys.people,
          queryKeys.matches,
          queryKeys.groups,
          queryKeys.contacts,
          queryKeys.groupConversations,
        ].map((queryKey) => client.invalidateQueries({ queryKey })),
      );
    },
  });

  return (
    <div className="space-y-4">
      <SearchBar
        label={t('admin.searchUsers')}
        onSearch={(text) => {
          setSearch(text);
          setPage(1);
          setConfirmingId(null);
        }}
      />
      <QueryState query={users}>
        {({ items, total }) => (
          <>
            {items.length === 0 && <p className="text-sm text-ink-400">{t('people.empty')}</p>}
            <ul className="divide-y divide-ink-700/60">
              {items.map((user) => (
                <li key={user.id} className="flex flex-wrap items-center gap-2 py-3">
                  <Avatar name={user.username} size="sm" />
                  <div className="flex min-w-0 grow items-center gap-2">
                    <span className="truncate font-semibold">{user.username}</span>
                    {user.is_admin && <Badge>{t('admin.adminBadge')}</Badge>}
                    {user.id === me.id && <Badge>{t('admin.youBadge')}</Badge>}
                  </div>
                  {user.id !== me.id &&
                    (confirmingId === user.id ? (
                      <>
                        <p role="alert" className="basis-full text-sm text-amber-200 sm:basis-auto">
                          {t('admin.deleteUserWarning')}
                        </p>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={remove.isPending}
                          onClick={() => remove.mutate(user)}
                        >
                          {t('admin.confirmDeleteUser')}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setConfirmingId(null)}>
                          {t('common.cancel')}
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="danger"
                        size="sm"
                        aria-label={t('admin.deleteUser', { name: user.username })}
                        onClick={() => setConfirmingId(user.id)}
                      >
                        {t('common.delete')}
                      </Button>
                    ))}
                </li>
              ))}
            </ul>
            <Pagination page={page} pageCount={Math.ceil(total / PAGE_SIZE)} onChange={setPage} />
          </>
        )}
      </QueryState>
    </div>
  );
}
