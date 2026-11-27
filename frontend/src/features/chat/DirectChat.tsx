import { api, unwrap } from '../../api/client';
import { queryKeys } from '../../app/queryKeys';
import { ChatThread, MESSAGE_PAGE_SIZE } from './ChatThread';

export function DirectChat({ userId, name }: { userId: number; name: string }) {
  const params = { path: { user_id: userId } };
  return (
    <ChatThread
      title={name}
      queryKey={queryKeys.conversation(userId)}
      load={async (beforeId) => {
        const query = { limit: MESSAGE_PAGE_SIZE, before_id: beforeId };
        const messages = await unwrap(
          api.GET('/api/messages/direct/{user_id}', { params: { ...params, query } }),
        );
        return messages.map((message) => ({
          id: message.id,
          senderId: message.sender_id,
          body: message.body,
          createdAt: message.created_at,
        }));
      }}
      send={(body) =>
        unwrap(api.POST('/api/messages/direct/{user_id}', { params, body: { body } }))
      }
    />
  );
}
