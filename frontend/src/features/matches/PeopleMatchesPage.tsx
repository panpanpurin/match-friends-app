import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, unwrap } from '../../api/client';
import { queryKeys } from '../../app/queryKeys';
import { PagePanel } from '../../components/PagePanel';
import { Pagination } from '../../components/Pagination';
import { QueryState } from '../../components/QueryState';
import { PeopleMatchesArt } from '../../illustrations';
import { FriendButton } from '../people/FriendButton';
import { MATCH_PAGE_SIZE, MatchGrid } from './MatchGrid';

export function PeopleMatchesPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const matches = useQuery({
    queryKey: [...queryKeys.matches, 'people', page],
    queryFn: () =>
      unwrap(
        api.GET('/api/matches/users', {
          params: { query: { limit: MATCH_PAGE_SIZE, offset: (page - 1) * MATCH_PAGE_SIZE } },
        }),
      ),
    placeholderData: keepPreviousData,
  });
  return (
    <PagePanel
      title={t('matches.peopleTitle')}
      subtitle={t('matches.peopleSubtitle')}
      art={<PeopleMatchesArt />}
    >
      <QueryState query={matches}>
        {({ items, total }) => (
          <>
            <MatchGrid
              kind="person"
              matches={items.map(({ id, username, score, is_friend }) => ({
                id,
                name: username,
                score,
                action: <FriendButton userId={id} isFriend={is_friend} />,
              }))}
            />
            <Pagination
              page={page}
              pageCount={Math.ceil(total / MATCH_PAGE_SIZE)}
              onChange={setPage}
            />
          </>
        )}
      </QueryState>
    </PagePanel>
  );
}
