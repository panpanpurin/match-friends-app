import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { fakeApi, makeMe } from '../../test/fakeApi';
import { renderApp } from '../../test/renderApp';

const games = { id: 1, name: 'Games' };
const players = { id: 7, name: 'Players', preferences: [games], member_count: 2, is_member: true };

test('the group list is paginated by the server', async () => {
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'GET /api/groups': ({ url }) => {
      const offset = Number(url.searchParams.get('offset'));
      const group = { preferences: [], member_count: 1, is_member: false };
      return [200, { items: [{ ...group, id: offset + 1, name: `Group ${offset}` }], total: 6 }];
    },
  });
  const user = renderApp('/groups');

  expect(await screen.findByText('Group 0')).toBeVisible();
  expect(screen.getByText('1 member')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Next' }));
  expect(await screen.findByText('Group 5')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
});

test('members can open the chat from the group list', async () => {
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'GET /api/groups': () => [200, { items: [players], total: 1 }],
  });
  renderApp('/groups');
  const link = await screen.findByRole('link', { name: 'Open chat' });
  expect(link).toHaveAttribute('href', '/chat/groups/7');
});

test('a group can be joined and left', async () => {
  let isMember = false;
  const calls = fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'GET /api/groups': () => [
      200,
      { items: [{ ...players, is_member: isMember, member_count: isMember ? 3 : 2 }], total: 1 },
    ],
    'PUT /api/groups/7/members/me': () => {
      isMember = true;
      return [204];
    },
    'DELETE /api/groups/7/members/me': () => {
      isMember = false;
      return [204];
    },
  });
  const user = renderApp('/groups');

  await user.click(await screen.findByRole('button', { name: 'Join' }));
  expect(await screen.findByText('3 members')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Open chat' })).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Leave' }));
  expect(await screen.findByRole('button', { name: 'Join' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Open chat' })).not.toBeInTheDocument();
  expect(calls.map((call) => call.route)).toEqual(
    expect.arrayContaining(['PUT /api/groups/7/members/me', 'DELETE /api/groups/7/members/me']),
  );
});

test('searching starts again from the first page and says when nothing is found', async () => {
  const requests: { search: string | null; offset: string | null }[] = [];
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'GET /api/groups': ({ url }) => {
      const search = url.searchParams.get('search');
      requests.push({ search, offset: url.searchParams.get('offset') });
      return search
        ? [200, { items: [], total: 0 }]
        : [200, { items: [{ ...players, id: 1, name: 'Any' }], total: 20 }];
    },
  });
  const user = renderApp('/groups');

  await user.click(await screen.findByRole('button', { name: 'Next' }));
  await user.type(screen.getByLabelText('Search groups'), 'zzz');
  await user.click(screen.getByRole('button', { name: 'Search' }));

  expect(await screen.findByText('No groups found.')).toBeVisible();
  expect(requests.at(-1)).toEqual({ search: 'zzz', offset: '0' });
});
