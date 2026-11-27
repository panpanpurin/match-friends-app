import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { fakeApi, makeMe } from '../../test/fakeApi';
import { renderApp } from '../../test/renderApp';

const bob = { id: 2, username: 'bob' };

test('matches are paginated by the server', async () => {
  const offsets: (string | null)[] = [];
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'GET /api/matches/users': ({ url }) => {
      offsets.push(url.searchParams.get('offset'));
      const id = Number(url.searchParams.get('offset')) + 2;
      return [
        200,
        { items: [{ id, username: `user${id}`, score: 0.5, is_friend: false }], total: 13 },
      ];
    },
  });
  const user = renderApp('/matches/people');

  expect(await screen.findByText('user2')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Next' }));
  expect(await screen.findByText('user14')).toBeVisible();
  expect(offsets).toEqual(['0', '12']);
});

test('a failed action shows a translated message', async () => {
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'GET /api/matches/users': () => [
      200,
      { items: [{ ...bob, score: 1 / 3, is_friend: false }], total: 1 },
    ],
    'PUT /api/me/friends/2': () => [403, { code: 'blocked', message: '' }],
  });
  const user = renderApp('/matches/people');

  expect(await screen.findByText('33.3% match')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Add friend' }));
  expect(await screen.findByText('You cannot interact with this user.')).toBeVisible();
});

test('a failed page offers a retry', async () => {
  let broken = true;
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'GET /api/matches/groups': () =>
      broken ? [400, { code: 'nope' }] : [200, { items: [], total: 0 }],
  });
  const user = renderApp('/matches/groups');

  expect(await screen.findByText('Something went wrong. Try again.')).toBeVisible();
  broken = false;
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText(/No matches yet/)).toBeVisible();
});
