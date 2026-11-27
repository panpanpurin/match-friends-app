import { ChatBubbleLeftRightIcon } from '@heroicons/react/16/solid';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { api, unwrap } from '../../api/client';
import { queryKeys } from '../../app/queryKeys';
import { Avatar } from '../../components/Avatar';
import { buttonClass } from '../../components/buttonClass';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { PagePanel } from '../../components/PagePanel';
import { Pagination } from '../../components/Pagination';
import { QueryState } from '../../components/QueryState';
import { SearchBar } from '../../components/SearchBar';
import { GroupsArt } from '../../illustrations';
import { MembershipButton } from './MembershipButton';

const PAGE_SIZE = 5;

export function GroupsPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const groups = useQuery({
    queryKey: [...queryKeys.groups, search, page],
    queryFn: () =>
      unwrap(
        api.GET('/api/groups', {
          params: { query: { search, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE } },
        }),
      ),
    placeholderData: keepPreviousData,
  });

  return (
    <PagePanel title={t('groups.title')} subtitle={t('groups.subtitle')} art={<GroupsArt />}>
      <Card>
        <SearchBar
          label={t('groups.searchLabel')}
          onSearch={(text) => {
            setSearch(text);
            setPage(1);
          }}
        />
        <div className="mt-5">
          <QueryState query={groups}>
            {({ items, total }) => (
              <>
                {items.length === 0 && (
                  <EmptyState art={<GroupsArt />}>{t('groups.empty')}</EmptyState>
                )}
                <ul className="divide-y divide-ink-700/60">
                  {items.map((group) => (
                    <li key={group.id} className="flex flex-wrap items-center gap-3 py-4">
                      <Avatar name={group.name} shape="square" />
                      <div className="min-w-0 grow">
                        <p className="truncate font-semibold text-white">{group.name}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span className="text-xs text-ink-400">
                            {t('groups.members', { count: group.member_count })}
                          </span>
                          {group.preferences.map((preference) => (
                            <span
                              key={preference.id}
                              className="rounded-full bg-ink-800 px-2 py-0.5 text-xs font-medium text-ink-300"
                            >
                              {preference.name}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {group.is_member && (
                          <Link
                            to={`/chat/groups/${group.id}`}
                            className={buttonClass('secondary', 'sm')}
                          >
                            <ChatBubbleLeftRightIcon className="size-4" aria-hidden="true" />
                            {t('groups.openChat')}
                          </Link>
                        )}
                        <MembershipButton groupId={group.id} isMember={group.is_member} />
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
