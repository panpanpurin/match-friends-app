import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useMe } from '../features/auth/session';
import { queryKeys } from './queryKeys';

/** What the server sends on /api/events (see backend/app/core/events.py). */
type LiveEvent =
  { type: 'ready' } | { type: 'direct'; user_id: number } | { type: 'group'; group_id: number };

/** After the stream is refused (server down, session over), try again after this long. */
const RECONNECT_MS = 5_000;

function parse(data: string): LiveEvent | null {
  try {
    const event = JSON.parse(data) as Partial<LiveEvent>;
    return typeof event === 'object' && event !== null && typeof event.type === 'string'
      ? (event as LiveEvent)
      : null;
  } catch {
    return null;
  }
}

function reloadEverything(client: QueryClient) {
  for (const queryKey of [
    queryKeys.contacts,
    queryKeys.conversations,
    queryKeys.groupConversations,
  ]) {
    void client.invalidateQueries({ queryKey });
  }
}

/**
 * Keeps one server-sent events stream open while signed in. Events only name the
 * conversation that changed; it is then reloaded through the normal API.
 */
export function useLiveUpdates() {
  const client = useQueryClient();
  const me = useMe();
  // The server picks the groups to listen to when the stream opens, so reopen it when they change.
  const groups = me.groups
    .map((group) => group.id)
    .sort((a, b) => a - b)
    .join(',');
  const [attempt, setAttempt] = useState(0);
  const connectedBefore = useRef(false);

  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const source = new EventSource('/api/events');
    let retry: ReturnType<typeof setTimeout> | undefined;

    source.onmessage = (message: MessageEvent<string>) => {
      const event = parse(message.data);
      if (event?.type === 'ready') {
        // Events may have been missed while disconnected; the very first time, nothing was.
        if (connectedBefore.current) reloadEverything(client);
        connectedBefore.current = true;
      } else if (event?.type === 'direct') {
        void client.invalidateQueries({ queryKey: queryKeys.conversation(event.user_id) });
        void client.invalidateQueries({ queryKey: queryKeys.contacts });
      } else if (event?.type === 'group') {
        void client.invalidateQueries({ queryKey: queryKeys.groupConversation(event.group_id) });
      }
    };
    source.onerror = () => {
      // The browser reconnects by itself after a dropped connection, but gives up for good
      // when the server answers with an error.
      if (source.readyState !== EventSource.CLOSED) return;
      // If the session ended, this sends the user to the sign-in page.
      void client.invalidateQueries({ queryKey: queryKeys.me });
      retry = setTimeout(() => setAttempt((count) => count + 1), RECONNECT_MS);
    };

    return () => {
      clearTimeout(retry);
      source.close();
    };
  }, [client, groups, attempt]);
}
