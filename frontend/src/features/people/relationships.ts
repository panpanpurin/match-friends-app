import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../../api/client';
import { queryKeys } from '../../app/queryKeys';

function useRefreshRelationships() {
  const client = useQueryClient();
  return () =>
    Promise.all(
      [queryKeys.me, queryKeys.people, queryKeys.matches, queryKeys.contacts].map((queryKey) =>
        client.invalidateQueries({ queryKey }),
      ),
    );
}

export function useSetFriend() {
  const refresh = useRefreshRelationships();
  return useMutation({
    mutationFn: ({ userId, friend }: { userId: number; friend: boolean }) => {
      const params = { params: { path: { user_id: userId } } };
      return friend
        ? unwrap(api.PUT('/api/me/friends/{user_id}', params))
        : unwrap(api.DELETE('/api/me/friends/{user_id}', params));
    },
    onSuccess: refresh,
  });
}

export function useSetBlocked() {
  const client = useQueryClient();
  const refresh = useRefreshRelationships();
  return useMutation({
    mutationFn: ({ userId, blocked }: { userId: number; blocked: boolean }) => {
      const params = { params: { path: { user_id: userId } } };
      return blocked
        ? unwrap(api.PUT('/api/me/blocked/{user_id}', params))
        : unwrap(api.DELETE('/api/me/blocked/{user_id}', params));
    },
    onSuccess: (_, { userId }) => {
      client.removeQueries({ queryKey: queryKeys.conversation(userId) });
      client.removeQueries({ queryKey: queryKeys.groupConversations });
      return refresh();
    },
  });
}
