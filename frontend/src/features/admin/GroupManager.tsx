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
import { usePreferences } from '../preferences/usePreferences';
import { GroupForm, type GroupFields } from './GroupForm';

const PAGE_SIZE = 5;

interface Action {
  kind: 'edit' | 'delete';
  groupId: number;
}

export function GroupManager() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const catalogue = usePreferences();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<Action | null>(null);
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
  const refresh = () =>
    Promise.all(
      [queryKeys.me, queryKeys.groups, queryKeys.matches].map((queryKey) =>
        client.invalidateQueries({ queryKey }),
      ),
    );
  const update = useMutation({
    mutationFn: ({ group, fields }: { group: Group; fields: GroupFields }) =>
      unwrap(
        api.PUT('/api/groups/{group_id}', {
          params: { path: { group_id: group.id } },
          body: fields,
        }),
      ),
    meta: { inlineError: true },
    onSuccess: async (group) => {
      toast.success(t('admin.groupSaved', { name: group.name }));
      setAction(null);
      await refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (group: Group) =>
      unwrap(api.DELETE('/api/groups/{group_id}', { params: { path: { group_id: group.id } } })),
    onSuccess: async (_, group) => {
      toast.success(t('admin.groupDeleted', { name: group.name }));
      setAction(null);
      if (groups.data?.items.length === 1 && page > 1) setPage(page - 1);
      client.removeQueries({ queryKey: queryKeys.groupConversation(group.id) });
      await refresh();
    },
  });
  const start = (next: Action | null) => {
    update.reset();
    setAction(next);
  };
  const isActive = (kind: Action['kind'], group: Group) =>
    action?.kind === kind && action.groupId === group.id;

  return (
    <QueryState query={groups}>
      {({ items, total }) => (
        <>
          {items.length === 0 && <p className="text-sm text-ink-400">{t('groups.empty')}</p>}
          <ul className="divide-y divide-ink-700/60">
            {items.map((group) => (
              <li key={group.id} className="py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Avatar name={group.name} size="sm" shape="square" />
                  <div className="min-w-0 grow">
                    <p className="truncate font-semibold">{group.name}</p>
                    <p className="text-xs text-ink-400">
                      {t('groups.members', { count: group.member_count })}
                    </p>
                  </div>
                  {isActive('delete', group) ? (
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
                      <Button variant="ghost" size="sm" onClick={() => start(null)}>
                        {t('common.cancel')}
                      </Button>
                    </>
                  ) : (
                    !isActive('edit', group) && (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          aria-label={t('admin.editGroup', { name: group.name })}
                          onClick={() => start({ kind: 'edit', groupId: group.id })}
                        >
                          {t('common.edit')}
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          aria-label={t('admin.deleteGroup', { name: group.name })}
                          onClick={() => start({ kind: 'delete', groupId: group.id })}
                        >
                          {t('common.delete')}
                        </Button>
                      </>
                    )
                  )}
                </div>
                {isActive('edit', group) && (
                  <div className="mt-4 rounded-xl border border-ink-700 bg-ink-900/40 p-4">
                    <GroupForm
                      preferences={catalogue.data ?? []}
                      initial={group}
                      submitLabel={t('common.save')}
                      pending={update.isPending}
                      error={update.error}
                      onSubmit={(fields) => update.mutate({ group, fields })}
                      onCancel={() => start(null)}
                    />
                  </div>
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
