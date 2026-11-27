import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, unwrap } from '../../api/client';
import { queryKeys } from '../../app/queryKeys';
import { Button } from '../../components/Button';

function useSetMembership(groupId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (member: boolean) => {
      const params = { params: { path: { group_id: groupId } } };
      return member
        ? unwrap(api.PUT('/api/groups/{group_id}/members/me', params))
        : unwrap(api.DELETE('/api/groups/{group_id}/members/me', params));
    },
    onSuccess: () => {
      client.removeQueries({ queryKey: queryKeys.groupConversation(groupId) });
      return Promise.all(
        [queryKeys.me, queryKeys.groups, queryKeys.matches].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}

export function MembershipButton({ groupId, isMember }: { groupId: number; isMember: boolean }) {
  const { t } = useTranslation();
  const setMembership = useSetMembership(groupId);
  return (
    <Button
      variant={isMember ? 'ghost' : 'primary'}
      size="sm"
      disabled={setMembership.isPending}
      onClick={() => setMembership.mutate(!isMember)}
    >
      {isMember ? t('groups.leave') : t('groups.join')}
    </Button>
  );
}
