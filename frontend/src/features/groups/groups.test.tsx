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
