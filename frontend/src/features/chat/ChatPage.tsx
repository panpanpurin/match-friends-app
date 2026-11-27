import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { NavLink, useParams } from 'react-router';
import { api, unwrap } from '../../api/client';
import { queryKeys } from '../../app/queryKeys';
import { Avatar } from '../../components/Avatar';
import { QueryState } from '../../components/QueryState';
import { ChatArt } from '../../illustrations';
import { useMe } from '../auth/session';
import { DirectChat } from './DirectChat';
import { GroupChat } from './GroupChat';

function parseId(value: string | undefined): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function ChatPage() {
  const { t } = useTranslation();
  const me = useMe();
  const params = useParams();
  const userId = parseId(params.userId);
  const groupId = parseId(params.groupId);
  const contacts = useQuery({
    queryKey: queryKeys.contacts,
    // Kept fresh by the live-updates stream (app/useLiveUpdates.ts).
    queryFn: () => unwrap(api.GET('/api/messages/contacts')),
  });
  const open = userId !== null || groupId !== null;

  return (
    <div className="mx-auto flex w-full max-w-6xl grow px-4 py-6 sm:px-6 sm:py-8">
      <section className="flex min-h-[36rem] w-full overflow-hidden rounded-3xl border border-ink-700/70 bg-ink-900/80 shadow-2xl shadow-black/30 md:h-[calc(100vh-10rem)]">
        {/* On phones, the list and the conversation take turns. */}
        <aside
          className={`w-full flex-col border-ink-700/70 md:flex md:w-72 md:shrink-0 md:border-r ${open ? 'hidden' : 'flex'}`}
        >
          <h1 className="px-5 pt-5 pb-3 text-xl font-extrabold">{t('chat.title')}</h1>
          <div className="min-h-0 grow overflow-y-auto px-3 pb-4">
            <ListTitle>{t('nav.people')}</ListTitle>
            <QueryState query={contacts}>
              {(users) =>
                users.length === 0 ? (
                  <Hint>{t('chat.noContacts')}</Hint>
                ) : (
                  <ChatLinks
                    shape="circle"
                    items={users.map(({ id, username }) => ({ to: `/chat/${id}`, name: username }))}
                  />
                )
              }
            </QueryState>

            <ListTitle>{t('nav.groups')}</ListTitle>
            {me.groups.length === 0 ? (
              <Hint>{t('chat.noGroups')}</Hint>
            ) : (
              <ChatLinks
                shape="square"
                items={me.groups.map(({ id, name }) => ({ to: `/chat/groups/${id}`, name }))}
              />
            )}
          </div>
        </aside>

        <div className={`min-w-0 grow flex-col md:flex ${open ? 'flex' : 'hidden'}`}>
          {userId !== null && (
            <DirectChat
              key={`user-${userId}`}
              userId={userId}
              name={contacts.data?.find((user) => user.id === userId)?.username ?? ''}
            />
          )}
          {groupId !== null && <GroupChat key={`group-${groupId}`} groupId={groupId} />}
          {!open && (
            <div className="flex grow flex-col items-center justify-center gap-4 p-8 text-center">
              <div className="size-44">
                <ChatArt />
              </div>
              <p className="text-ink-300">{t('chat.pickConversation')}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function ListTitle({ children }: { children: string }) {
  return (
    <h2 className="mt-4 mb-2 px-2 text-xs font-bold tracking-wider text-ink-400 uppercase">
      {children}
    </h2>
  );
}

function Hint({ children }: { children: string }) {
  return <p className="px-2 text-sm text-ink-400">{children}</p>;
}

interface ChatLinksProps {
  items: { to: string; name: string }[];
  shape: 'circle' | 'square';
}

function ChatLinks({ items, shape }: ChatLinksProps) {
  return (
    <ul className="space-y-0.5">
      {items.map(({ to, name }) => (
        <li key={to}>
          <NavLink
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-2 py-2 text-sm font-semibold transition-colors ${
                isActive
                  ? 'bg-brand/20 text-white'
                  : 'text-ink-300 hover:bg-ink-800 hover:text-white'
              }`
            }
          >
            <Avatar name={name} size="sm" shape={shape} />
            <span className="truncate">{name}</span>
          </NavLink>
        </li>
      ))}
    </ul>
  );
}
