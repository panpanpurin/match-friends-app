import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { fakeApi, makeMe } from '../../test/fakeApi';
import { renderApp } from '../../test/renderApp';

const bob = { id: 2, username: 'bob' };
const games = { id: 1, name: 'Games' };
const players = { id: 7, name: 'Players', preferences: [games], member_count: 2, is_member: true };
const members = [
  { id: 1, username: 'carol' },
  { id: 2, username: 'bob' },
];

function message(id: number, body = `message ${id}`) {
  return { id, sender_id: 2, recipient_id: 1, body, created_at: '2026-01-01T12:00:00Z' };
}

/** Stands in for the browser's EventSource, which jsdom does not have. */
class FakeEventSource {
  static CLOSED = 2;
  static instances: FakeEventSource[] = [];
  readyState = 1;
  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public url: string) {
    FakeEventSource.instances.push(this);
  }
  close() {
    this.readyState = FakeEventSource.CLOSED;
  }
  emit(event: object) {
    act(() => this.onmessage?.({ data: JSON.stringify(event) }));
  }
}

function streamAt(index: number): FakeEventSource {
  const stream = FakeEventSource.instances[index];
  if (!stream) throw new Error(`No stream number ${index}`);
  return stream;
}

function useFakeEventSource() {
  FakeEventSource.instances = [];
  vi.stubGlobal('EventSource', FakeEventSource);
}

afterEach(() => {
  vi.useRealTimers();
});

test('messages are sent without reloading the page', async () => {
  const messages: object[] = [];
  fakeApi({
    'GET /api/me': () => [200, makeMe({ friends: [bob] })],
    'GET /api/messages/contacts': () => [200, [bob]],
    'GET /api/messages/direct/2': () => [200, [...messages]],
    'POST /api/messages/direct/2': ({ body }) => {
      const message = {
        id: 1,
        sender_id: 1,
        recipient_id: 2,
        created_at: '2026-01-01T12:00:00Z',
        ...(body as object),
      };
      messages.push(message);
      return [201, message];
    },
  });
  const user = renderApp('/chat');

  await user.click(await screen.findByRole('link', { name: 'bob' }));
  expect(await screen.findByText('No messages yet. Say hello!')).toBeVisible();
  const input = screen.getByLabelText('Type your message');
  await user.type(input, 'hello{Enter}');
  expect(await screen.findByText('hello')).toBeVisible();
  expect(input).toHaveValue('');
});

test('older messages load above the newest ones', async () => {
  const newest = Array.from({ length: 50 }, (_, index) => message(index + 11));
  const beforeIds: (string | null)[] = [];
  fakeApi({
    'GET /api/me': () => [200, makeMe({ friends: [bob] })],
    'GET /api/messages/contacts': () => [200, [bob]],
    'GET /api/messages/direct/2': ({ url }) => {
      const beforeId = url.searchParams.get('before_id');
      beforeIds.push(beforeId);
      expect(url.searchParams.get('limit')).toBe('50');
      return [200, beforeId ? [message(10, 'the very first one')] : newest];
    },
  });
  const user = renderApp('/chat/2');

  expect(await screen.findByText('message 60')).toBeVisible();
  expect(screen.queryByText('the very first one')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Load older messages' }));

  expect(await screen.findByText('the very first one')).toBeVisible();
  expect(beforeIds).toEqual([null, '11']);
  // A short page means there is nothing older left.
  expect(screen.queryByRole('button', { name: 'Load older messages' })).not.toBeInTheDocument();
});

test('a short first page has nothing older to load', async () => {
  fakeApi({
    'GET /api/me': () => [200, makeMe({ friends: [bob] })],
    'GET /api/messages/contacts': () => [200, [bob]],
    'GET /api/messages/direct/2': () => [200, [message(1)]],
  });
  renderApp('/chat/2');
  expect(await screen.findByText('message 1')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Load older messages' })).not.toBeInTheDocument();
});

test('new messages arrive through the live stream, without polling', async () => {
  useFakeEventSource();
  const messages = [message(1, 'hi carol')];
  let contactLoads = 0;
  fakeApi({
    'GET /api/me': () => [200, makeMe({ friends: [bob] })],
    'GET /api/messages/contacts': () => {
      contactLoads += 1;
      return [200, [bob]];
    },
    'GET /api/messages/direct/2': () => [200, [...messages]],
  });
  renderApp('/chat/2');
  expect(await screen.findByText('hi carol')).toBeVisible();
  const stream = streamAt(0);
  expect(stream.url).toBe('/api/events');
  stream.emit({ type: 'ready' });

  messages.push(message(2, 'are you there?'));
  stream.emit({ type: 'direct', user_id: 2 });

  expect(await screen.findByText('are you there?')).toBeVisible();
  await waitFor(() => expect(contactLoads).toBe(2));
});

test('the stream is opened again after the server refuses it', async () => {
  useFakeEventSource();
  fakeApi({ 'GET /api/me': () => [200, makeMe()] });
  renderApp('/');
  await waitFor(() => expect(FakeEventSource.instances).toHaveLength(1));
  vi.useFakeTimers({ shouldAdvanceTime: true });

  // The browser gives up for good after an error answer, so the app tries again later.
  const refused = streamAt(0);
  refused.readyState = FakeEventSource.CLOSED;
  act(() => refused.onerror?.());
  await act(() => vi.advanceTimersByTimeAsync(5_000));

  await waitFor(() => expect(FakeEventSource.instances).toHaveLength(2));
});

test('joining a group reopens the stream so it hears that group', async () => {
  useFakeEventSource();
  const players = { id: 4, name: 'Players' };
  let groups: (typeof players)[] = [];
  fakeApi({
    'GET /api/me': () => [200, makeMe({ groups })],
    'GET /api/groups': () => [
      200,
      { items: [{ ...players, preferences: [], member_count: 0, is_member: false }], total: 1 },
    ],
    'PUT /api/groups/4/members/me': () => {
      groups = [players];
      return [204];
    },
  });
  const user = renderApp('/groups');
  await user.click(await screen.findByRole('button', { name: 'Join' }));

  await waitFor(() => expect(FakeEventSource.instances).toHaveLength(2));
  expect(streamAt(0).readyState).toBe(FakeEventSource.CLOSED);
});

test('group chat shows who wrote each message and sends new ones', async () => {
  const messages: object[] = [
    { id: 1, sender: members[1], body: 'anyone up?', created_at: '2026-01-01T12:00:00Z' },
  ];
  fakeApi({
    'GET /api/me': () => [200, makeMe({ groups: [{ id: 7, name: 'Players' }] })],
    'GET /api/messages/contacts': () => [200, []],
    'GET /api/groups/7': () => [200, { ...players, members }],
    'GET /api/groups/7/messages': () => [200, [...messages]],
    'POST /api/groups/7/messages': ({ body }) => {
      const message = {
        id: 2,
        sender: members[0],
        created_at: '2026-01-01T12:01:00Z',
        ...(body as object),
      };
      messages.push(message);
      return [201, message];
    },
  });
  const user = renderApp('/chat');

  await user.click(await screen.findByRole('link', { name: 'Players' }));
  const thread = await screen.findByRole('region', { name: 'Conversation with Players' });
  expect(within(thread).getByText('carol, bob')).toBeVisible();
  const received = (await within(thread).findByText('anyone up?')).closest('li');
  expect(received).toHaveTextContent('bob');

  await user.type(within(thread).getByLabelText('Type your message'), 'me!{Enter}');
  const sent = (await within(thread).findByText('me!')).closest('li');
  expect(sent).not.toHaveTextContent('carol');
});

test('people outside the group see why they cannot read it', async () => {
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'GET /api/messages/contacts': () => [200, []],
    'GET /api/groups/7': () => [200, { ...players, is_member: false, members }],
    'GET /api/groups/7/messages': () => [403, { code: 'not_a_member', message: '' }],
  });
  renderApp('/chat/groups/7');
  expect(await screen.findByText('Join the group to see its messages.')).toBeVisible();
  expect(screen.queryByLabelText('Type your message')).not.toBeInTheDocument();
});
