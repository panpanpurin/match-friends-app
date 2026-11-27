import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, unwrap } from '../../api/client';
import { queryKeys } from '../../app/queryKeys';
import { PagePanel } from '../../components/PagePanel';
import { Pagination } from '../../components/Pagination';
import { QueryState } from '../../components/QueryState';
import { GroupMatchesArt } from '../../illustrations';
import { MembershipButton } from '../groups/MembershipButton';
import { MATCH_PAGE_SIZE, MatchGrid } from './MatchGrid';

export function GroupMatchesPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const matches = useQuery({
    queryKey: [...queryKeys.matches, 'groups', page],
    queryFn: () =>
      unwrap(
        api.GET('/api/matches/groups', {
          params: { query: { limit: MATCH_PAGE_SIZE, offset: (page - 1) * MATCH_PAGE_SIZE } },
        }),
      ),
    placeholderData: keepPreviousData,
  });
  return (
    <PagePanel
      title={t('matches.groupsTitle')}
      subtitle={t('matches.groupsSubtitle')}
      art={<GroupMatchesArt />}
    >
      <QueryState query={matches}>
        {({ items, total }) => (
          <>
            <MatchGrid
              kind="group"
              matches={items.map(({ id, name, score, is_member }) => ({
                id,
                name,
                score,
                action: <MembershipButton groupId={id} isMember={is_member} />,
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
