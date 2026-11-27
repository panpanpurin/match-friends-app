import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { api, unwrap } from '../../api/client';
import type { Group } from '../../api/types';
import { queryKeys } from '../../app/queryKeys';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Pagination } from '../../components/Pagination';
import { QueryState } from '../../components/QueryState';

const PAGE_SIZE = 5;

export function GroupRemover() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const groups = useQuery({
    queryKey: [...queryKeys.groups, 'admin', page],
    queryFn: () =>
      unwrap(
        api.GET('/api/groups', {
          params: { query: { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE } },
        }),
      ),
    placeholderData: keepPreviousData,
  });
  const remove = useMutation({
    mutationFn: (group: Group) =>
      unwrap(api.DELETE('/api/groups/{group_id}', { params: { path: { group_id: group.id } } })),
    onSuccess: async (_, group) => {
      toast.success(t('admin.groupDeleted', { name: group.name }));
      setConfirmingId(null);
      if (groups.data?.items.length === 1 && page > 1) setPage(page - 1);
      client.removeQueries({ queryKey: queryKeys.groupConversation(group.id) });
      await Promise.all(
        [queryKeys.me, queryKeys.groups, queryKeys.matches].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });

  return (
    <QueryState query={groups}>
      {({ items, total }) => (
        <>
          {items.length === 0 && <p className="text-sm text-ink-400">{t('groups.empty')}</p>}
          <ul className="divide-y divide-ink-700/60">
            {items.map((group) => (
              <li key={group.id} className="flex flex-wrap items-center gap-2 py-3">
                <Avatar name={group.name} size="sm" shape="square" />
                <div className="min-w-0 grow">
                  <p className="truncate font-semibold">{group.name}</p>
                  <p className="text-xs text-ink-400">
                    {t('groups.members', { count: group.member_count })}
                  </p>
                </div>
                {confirmingId === group.id ? (
                  <>
                    <p role="alert" className="basis-full text-sm text-amber-200 sm:basis-auto">
                      {t('admin.deleteWarning')}
                    </p>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(group)}
                    >
                      {t('admin.confirmDelete')}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirmingId(null)}>
                      {t('common.cancel')}
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="danger"
                    size="sm"
                    aria-label={t('admin.deleteGroup', { name: group.name })}
                    onClick={() => setConfirmingId(group.id)}
                  >
                    {t('common.delete')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <Pagination page={page} pageCount={Math.ceil(total / PAGE_SIZE)} onChange={setPage} />
        </>
      )}
    </QueryState>
  );
}
