import { screen, waitFor, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { fakeApi, makeMe } from '../../test/fakeApi';
import { renderApp } from '../../test/renderApp';

const games = { id: 1, name: 'Games' };
const books = { id: 2, name: 'Books' };
const players = { id: 7, name: 'Players', preferences: [games], member_count: 2, is_member: true };
const noUsers = {
  'GET /api/admin/users': () => [200, { items: [], total: 0 }] as [number, unknown],
};

test('the admin page is hidden from other users', async () => {
  fakeApi({ 'GET /api/me': () => [200, makeMe()] });
  renderApp('/admin');
  expect(await screen.findByText('Page not found')).toBeVisible();
});

test('admins edit the catalogue and are warned about removals', async () => {
  const calls = fakeApi({
    'GET /api/me': () => [200, makeMe({ is_admin: true })],
    'GET /api/preferences': () => [200, [{ id: 1, name: 'Games' }]],
    'GET /api/groups': () => [200, { items: [], total: 0 }],
    ...noUsers,
    'PUT /api/preferences': () => [200, [{ id: 2, name: 'Books' }]],
  });
  const user = renderApp('/admin');

  await user.type(await screen.findByLabelText('New preference'), 'Books{Enter}');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Remove Games' }));
  expect(screen.getByRole('alert')).toHaveTextContent(/also removes it from every person/);
  await user.click(screen.getByRole('button', { name: 'Save' }));

  expect(await screen.findByText('Preferences saved.')).toBeVisible();
  expect(calls).toContainEqual({ route: 'PUT /api/preferences', body: { names: ['Books'] } });
});

test('the report is downloaded in the current language', async () => {
  const blobs: Blob[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  URL.createObjectURL = (blob) => {
    blobs.push(blob as Blob);
    return 'blob:report';
  };
  URL.revokeObjectURL = () => undefined;
  fakeApi({
    'GET /api/me': () => [200, makeMe({ is_admin: true })],
    'GET /api/preferences': () => [200, []],
    'GET /api/groups': () => [200, { items: [], total: 0 }],
    ...noUsers,
    'GET /api/admin/report': () => [
      200,
      { users: 1200, preferences: 7, groups: 4, direct_messages: 12 },
    ],
  });
  const user = renderApp('/admin');
  await user.click(await screen.findByRole('button', { name: 'Download report' }));
  await waitFor(() => expect(blobs).toHaveLength(1));
  const text = await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsText(blobs[0] as Blob);
  });
  expect(text).toBe(
    'Registered users: 1,200\nRegistered preferences: 7\nRegistered groups: 4\nPrivate messages sent: 12\n',
  );
});

test('admins create a group with preferences', async () => {
  let items: object[] = [];
  const calls = fakeApi({
    'GET /api/me': () => [200, makeMe({ is_admin: true })],
    'GET /api/preferences': () => [200, [games]],
    'GET /api/groups': () => [200, { items, total: items.length }],
    ...noUsers,
    'POST /api/groups': () => {
      items = [players];
      return [201, players];
    },
  });
  const user = renderApp('/admin');

  await user.click(await screen.findByRole('button', { name: 'Create group' }));
  expect(screen.getByText('Enter a name for the group.')).toBeVisible();

  await user.type(screen.getByLabelText('Group name'), ' Players ');
  await user.click(screen.getByLabelText('Games'));
  await user.click(screen.getByRole('button', { name: 'Create group' }));

  expect(await screen.findByText('Group Players created.')).toBeVisible();
  expect(await screen.findByRole('button', { name: 'Delete Players' })).toBeVisible();
  expect(screen.getByLabelText('Group name')).toHaveValue('');
  expect(calls).toContainEqual({
    route: 'POST /api/groups',
    body: { name: 'Players', preference_ids: [1] },
  });
});

test('a repeated group name is explained', async () => {
  fakeApi({
    'GET /api/me': () => [200, makeMe({ is_admin: true })],
    'GET /api/preferences': () => [200, []],
    'GET /api/groups': () => [200, { items: [], total: 0 }],
    ...noUsers,
    'POST /api/groups': () => [409, { code: 'group_name_taken', message: '' }],
  });
  const user = renderApp('/admin');
  await user.type(await screen.findByLabelText('Group name'), 'Players{Enter}');
  expect(await screen.findByText('A group with that name already exists.')).toBeVisible();
});

test('deleting a group asks for confirmation', async () => {
  let items: object[] = [players];
  const calls = fakeApi({
    'GET /api/me': () => [200, makeMe({ is_admin: true })],
    'GET /api/preferences': () => [200, []],
    'GET /api/groups': () => [200, { items, total: items.length }],
    ...noUsers,
    'DELETE /api/groups/7': () => {
      items = [];
      return [204];
    },
  });
  const user = renderApp('/admin');
  const deleted = () => calls.some((call) => call.route === 'DELETE /api/groups/7');

  await user.click(await screen.findByRole('button', { name: 'Delete Players' }));
  expect(screen.getByRole('alert')).toHaveTextContent('cannot be undone');
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(deleted()).toBe(false);

  await user.click(screen.getByRole('button', { name: 'Delete Players' }));
  await user.click(screen.getByRole('button', { name: 'Delete group' }));
  await waitFor(() => expect(deleted()).toBe(true));
  expect(await screen.findByText('No groups found.')).toBeVisible();
});

test('admins rename a group and change its preferences', async () => {
  let group: object = players;
  const calls = fakeApi({
    'GET /api/me': () => [200, makeMe({ is_admin: true })],
    'GET /api/preferences': () => [200, [games, books]],
    'GET /api/groups': () => [200, { items: [group], total: 1 }],
    ...noUsers,
    'PUT /api/groups/7': () => {
      group = { ...players, name: 'Readers', preferences: [books] };
      return [200, group];
    },
  });
  const user = renderApp('/admin');

  const editButton = await screen.findByRole('button', { name: 'Edit Players' });
  const row = within(editButton.closest('li') as HTMLElement);
  await user.click(editButton);
  const name = row.getByLabelText('Group name');
  expect(name).toHaveValue('Players');
  expect(row.getByLabelText('Games')).toBeChecked();
  expect(row.getByLabelText('Books')).not.toBeChecked();

  await user.clear(name);
  await user.type(name, ' Readers ');
  await user.click(row.getByLabelText('Games'));
  await user.click(row.getByLabelText('Books'));
  await user.click(row.getByRole('button', { name: 'Save' }));

  expect(await screen.findByText('Group Readers saved.')).toBeVisible();
  expect(calls).toContainEqual({
    route: 'PUT /api/groups/7',
    body: { name: 'Readers', preference_ids: [2] },
  });
  expect(await screen.findByRole('button', { name: 'Edit Readers' })).toBeVisible();
  expect(screen.getAllByLabelText('Group name')).toHaveLength(1); // only the creator is left
});

test('a failed group edit is explained and can be cancelled', async () => {
  const calls = fakeApi({
    'GET /api/me': () => [200, makeMe({ is_admin: true })],
    'GET /api/preferences': () => [200, [games]],
    'GET /api/groups': () => [200, { items: [players], total: 1 }],
    ...noUsers,
    'PUT /api/groups/7': () => [409, { code: 'group_name_taken', message: '' }],
  });
  const user = renderApp('/admin');

  const editButton = await screen.findByRole('button', { name: 'Edit Players' });
  const row = within(editButton.closest('li') as HTMLElement);
  await user.click(editButton);
  await user.clear(row.getByLabelText('Group name'));
  await user.click(row.getByRole('button', { name: 'Save' }));
  expect(row.getByText('Enter a name for the group.')).toBeVisible();
  expect(calls.some((call) => call.route === 'PUT /api/groups/7')).toBe(false);

  await user.type(row.getByLabelText('Group name'), 'Readers');
  await user.click(row.getByRole('button', { name: 'Save' }));
  expect(await row.findByText('A group with that name already exists.')).toBeVisible();

  await user.click(row.getByRole('button', { name: 'Cancel' }));
  expect(row.queryByLabelText('Group name')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Edit Players' }));
  expect(row.getByLabelText('Group name')).toHaveValue('Players'); // starts over
  expect(row.queryByRole('alert')).not.toBeInTheDocument();
});

test('admins delete other accounts after confirming', async () => {
  const carol = { id: 1, username: 'carol', is_admin: true };
  const bob = { id: 2, username: 'bob', is_admin: false };
  let users = [bob, carol];
  const calls = fakeApi({
    'GET /api/me': () => [200, makeMe({ is_admin: true })],
    'GET /api/preferences': () => [200, []],
    'GET /api/groups': () => [200, { items: [], total: 0 }],
    'GET /api/admin/users': () => [200, { items: users, total: users.length }],
    'DELETE /api/users/2': () => {
      users = [carol];
      return [204];
    },
  });
  const user = renderApp('/admin');
  const accounts = within(await screen.findByRole('region', { name: 'Accounts' }));

  const ownRow = within((await accounts.findByText('carol')).closest('li') as HTMLElement);
  expect(ownRow.getByText('You')).toBeVisible();
  expect(ownRow.getByText('Admin')).toBeVisible();
  expect(ownRow.queryByRole('button')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Delete bob' }));
  expect(screen.getByRole('alert')).toHaveTextContent('cannot be undone');
  await user.click(screen.getByRole('button', { name: 'Delete account' }));

  expect(await screen.findByText('Account bob deleted.')).toBeVisible();
  expect(calls.some((call) => call.route === 'DELETE /api/users/2')).toBe(true);
  await waitFor(() => expect(accounts.queryByText('bob')).not.toBeInTheDocument());
});

test('admins search accounts', async () => {
  const everyone = [
    { id: 2, username: 'bob', is_admin: false },
    { id: 1, username: 'carol', is_admin: true },
  ];
  fakeApi({
    'GET /api/me': () => [200, makeMe({ is_admin: true })],
    'GET /api/preferences': () => [200, []],
    'GET /api/groups': () => [200, { items: [], total: 0 }],
    'GET /api/admin/users': ({ url }) => {
      const search = url.searchParams.get('search') ?? '';
      const items = everyone.filter(({ username }) => username.includes(search));
      return [200, { items, total: items.length }];
    },
  });
  const user = renderApp('/admin');
  const accounts = within(await screen.findByRole('region', { name: 'Accounts' }));

  expect(await accounts.findByText('bob')).toBeVisible();
  await user.type(accounts.getByLabelText('Search accounts'), 'car{Enter}');
  await waitFor(() => expect(accounts.queryByText('bob')).not.toBeInTheDocument());
  expect(accounts.getByText('carol')).toBeVisible();
});
