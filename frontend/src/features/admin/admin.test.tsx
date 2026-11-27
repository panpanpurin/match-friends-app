import { screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { fakeApi, makeMe } from '../../test/fakeApi';
import { renderApp } from '../../test/renderApp';

const games = { id: 1, name: 'Games' };
const players = { id: 7, name: 'Players', preferences: [games], member_count: 2, is_member: true };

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
