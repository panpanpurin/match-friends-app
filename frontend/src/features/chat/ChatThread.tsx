import { ChevronLeftIcon, PaperAirplaneIcon } from '@heroicons/react/20/solid';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { inputClass } from '../../components/inputClass';
import { QueryState } from '../../components/QueryState';
import { useMe } from '../auth/session';

/** Messages per request; a shorter page means there is nothing older. */
export const MESSAGE_PAGE_SIZE = 50;
/** Closer than this to the bottom counts as reading the latest messages. */
const NEAR_BOTTOM_PX = 80;

export interface ThreadMessage {
  id: number;
  senderId: number;
  /** Shown above messages from other people, when there is more than one. */
  senderName?: string;
  body: string;
  createdAt: string;
}

interface Props {
  title: string;
  subtitle?: string;
  isGroup?: boolean;
  queryKey: readonly unknown[];
  /** The newest messages before `beforeId` (or the newest of all), oldest first. */
  load: (beforeId: number | undefined) => Promise<ThreadMessage[]>;
  send: (body: string) => Promise<unknown>;
}

/**
 * One conversation, with a person or a group. Use a `key` so each one has its own draft.
 * New messages arrive through the live-updates stream (app/useLiveUpdates.ts), not polling.
 */
export function ChatThread({ title, subtitle, isGroup = false, queryKey, load, send }: Props) {
  const { t } = useTranslation();
  // Page 0 holds the newest messages; each next page is older.
  const messages = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => load(pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (oldestPage) =>
      oldestPage.length < MESSAGE_PAGE_SIZE ? undefined : oldestPage[0]?.id,
  });

  return (
    <section aria-label={t('chat.with', { name: title })} className="flex min-h-0 grow flex-col">
      <header className="flex items-center gap-3 border-b border-ink-700/70 px-4 py-3 sm:px-5">
        <Link
          to="/chat"
          className="-ml-1 rounded-lg p-1 text-ink-300 hover:bg-ink-800 hover:text-white md:hidden"
        >
          <ChevronLeftIcon className="size-5" aria-hidden="true" />
          <span className="sr-only">{t('common.back')}</span>
        </Link>
        {title && <Avatar name={title} shape={isGroup ? 'square' : 'circle'} />}
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold">{title || ' '}</h2>
          {subtitle && <p className="truncate text-xs text-ink-400">{subtitle}</p>}
        </div>
      </header>
      <QueryState query={messages}>
        {({ pages }) => (
          <>
            <MessageList
              messages={pages.toReversed().flat()}
              hasOlder={messages.hasNextPage}
              loadingOlder={messages.isFetchingNextPage}
              loadOlder={() => void messages.fetchNextPage()}
            />
            <MessageForm queryKey={queryKey} send={send} />
          </>
        )}
      </QueryState>
    </section>
  );
}

interface MessageListProps {
  messages: ThreadMessage[];
  hasOlder: boolean;
  loadingOlder: boolean;
  loadOlder: () => void;
}

function MessageList({ messages, hasOlder, loadingOlder, loadOlder }: MessageListProps) {
  const { t, i18n } = useTranslation();
  const me = useMe();
  const list = useRef<HTMLOListElement>(null);
  const nearBottom = useRef(true);
  // Set just before older messages are added on top, to keep the same ones in view.
  const distanceFromBottom = useRef<number | null>(null);
  const firstId = messages[0]?.id;
  const last = messages.at(-1);

  useLayoutEffect(() => {
    const element = list.current;
    if (!element || distanceFromBottom.current === null) return;
    element.scrollTop = element.scrollHeight - distanceFromBottom.current;
    distanceFromBottom.current = null;
  }, [firstId]);

  useEffect(() => {
    // Someone reading older messages is not pulled down, unless they sent the new one.
    const element = list.current;
    if (element && (nearBottom.current || last?.senderId === me.id)) {
      element.scrollTop = element.scrollHeight;
    }
  }, [last?.id, last?.senderId, me.id]);

  if (messages.length === 0) {
    return (
      <p className="flex grow items-center justify-center p-8 text-sm text-ink-400">
        {t('chat.noMessages')}
      </p>
    );
  }

  const showOlder = () => {
    const element = list.current;
    if (element) distanceFromBottom.current = element.scrollHeight - element.scrollTop;
    loadOlder();
  };

  const time = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'short', timeStyle: 'short' });
  return (
    <ol
      ref={list}
      onScroll={(event) => {
        const element = event.currentTarget;
        nearBottom.current =
          element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_BOTTOM_PX;
      }}
      className="flex min-h-0 grow flex-col gap-2 overflow-y-auto px-4 py-5 sm:px-5"
    >
      {hasOlder && (
        <li className="self-center pb-2">
          <Button variant="secondary" size="sm" disabled={loadingOlder} onClick={showOlder}>
            {t('chat.loadOlder')}
          </Button>
        </li>
      )}
      {messages.map((message) => {
        const mine = message.senderId === me.id;
        return (
          <li
            key={message.id}
            className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
              mine
                ? 'self-end rounded-br-md bg-brand text-white'
                : 'self-start rounded-bl-md bg-ink-800 text-ink-100'
            }`}
          >
            {!mine && message.senderName && (
              <p className="mb-0.5 text-xs font-bold text-accent">{message.senderName}</p>
            )}
            <p className="leading-relaxed wrap-anywhere whitespace-pre-wrap">{message.body}</p>
            <time
              dateTime={message.createdAt}
              className={`mt-1 block text-[0.6875rem] ${mine ? 'text-white/70' : 'text-ink-400'}`}
            >
              {time.format(new Date(message.createdAt))}
            </time>
          </li>
        );
      })}
    </ol>
  );
}

function MessageForm({ queryKey, send }: Pick<Props, 'queryKey' | 'send'>) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [text, setText] = useState('');
  const sending = useMutation({
    mutationFn: send,
    onSuccess: () => {
      setText('');
      return client.invalidateQueries({ queryKey });
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const body = text.trim();
    if (body && !sending.isPending) sending.mutate(body);
  };

  return (
    <form className="flex gap-2 border-t border-ink-700/70 p-3 sm:p-4" onSubmit={submit}>
      <input
        aria-label={t('chat.placeholder')}
        placeholder={t('chat.placeholder')}
        maxLength={2000}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className={inputClass}
      />
      <Button type="submit" className="h-11" disabled={sending.isPending || !text.trim()}>
        <PaperAirplaneIcon className="size-4" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">{t('chat.send')}</span>
      </Button>
    </form>
  );
}
