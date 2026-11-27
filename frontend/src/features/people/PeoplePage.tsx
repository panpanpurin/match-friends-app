import { NoSymbolIcon } from '@heroicons/react/16/solid';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { api, unwrap } from '../../api/client';
import { queryKeys } from '../../app/queryKeys';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { PagePanel } from '../../components/PagePanel';
import { Pagination } from '../../components/Pagination';
import { QueryState } from '../../components/QueryState';
import { SearchBar } from '../../components/SearchBar';
import { PeopleArt } from '../../illustrations';
import { useMe } from '../auth/session';
import { FriendButton } from './FriendButton';
import { useSetBlocked } from './relationships';

const PAGE_SIZE = 6;

export function PeoplePage() {
  const { t } = useTranslation();
  const me = useMe();
  const setBlocked = useSetBlocked();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const people = useQuery({
    queryKey: [...queryKeys.people, search, page],
    queryFn: () =>
      unwrap(
        api.GET('/api/users', {
          params: { query: { search, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE } },
        }),
      ),
    placeholderData: keepPreviousData,
  });
  const friendIds = new Set(me.friends.map((friend) => friend.id));

  return (
    <PagePanel title={t('people.title')} subtitle={t('people.subtitle')} art={<PeopleArt />}>
      <Card>
        <SearchBar
          label={t('people.searchLabel')}
          onSearch={(text) => {
            setSearch(text);
            setPage(1);
          }}
        />
        <div className="mt-5">
          <QueryState query={people}>
            {({ items, total }) => (
              <>
                {items.length === 0 && (
                  <EmptyState art={<PeopleArt />}>{t('people.empty')}</EmptyState>
                )}
                <ul className="divide-y divide-ink-700/60">
                  {items.map((user) => (
                    <li key={user.id} className="flex flex-wrap items-center gap-3 py-3">
                      <Avatar name={user.username} />
                      <span className="min-w-0 grow truncate font-semibold">{user.username}</span>
                      <div className="flex items-center gap-1.5">
                        <FriendButton userId={user.id} isFriend={friendIds.has(user.id)} />
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={setBlocked.isPending}
                          onClick={() =>
                            setBlocked.mutate(
                              { userId: user.id, blocked: true },
                              {
                                onSuccess: () => {
                                  toast.info(t('people.blocked', { name: user.username }));
                                  if (items.length === 1 && page > 1) setPage(page - 1);
                                },
                              },
                            )
                          }
                        >
                          <NoSymbolIcon className="size-4" aria-hidden="true" />
                          {t('people.block')}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
                <Pagination
                  page={page}
                  pageCount={Math.ceil(total / PAGE_SIZE)}
                  onChange={setPage}
                />
              </>
            )}
          </QueryState>
        </div>
      </Card>
    </PagePanel>
  );
}
