import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '../../api/client';
import { queryKeys } from '../../app/queryKeys';
import { ChatThread, MESSAGE_PAGE_SIZE } from './ChatThread';

export function GroupChat({ groupId }: { groupId: number }) {
  const params = { path: { group_id: groupId } };
  const group = useQuery({
    queryKey: [...queryKeys.groups, 'detail', groupId],
    queryFn: () => unwrap(api.GET('/api/groups/{group_id}', { params })),
  });
  return (
    <ChatThread
      title={group.data?.name ?? ''}
      isGroup
      subtitle={group.data?.members.map((member) => member.username).join(', ')}
      queryKey={queryKeys.groupConversation(groupId)}
      load={async (beforeId) => {
        const query = { limit: MESSAGE_PAGE_SIZE, before_id: beforeId };
        const messages = await unwrap(
          api.GET('/api/groups/{group_id}/messages', { params: { ...params, query } }),
        );
        return messages.map((message) => ({
          id: message.id,
          senderId: message.sender.id,
          senderName: message.sender.username,
          body: message.body,
          createdAt: message.created_at,
        }));
      }}
      send={(body) =>
        unwrap(api.POST('/api/groups/{group_id}/messages', { params, body: { body } }))
      }
    />
  );
}
