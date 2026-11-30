import { screen, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import { fakeApi, makeMe } from '../../test/fakeApi';
import { renderApp } from '../../test/renderApp';

const bob = { id: 2, username: 'bob' };

test('people can be searched and added as friends', async () => {
  let friends: (typeof bob)[] = [];
  const searches: (string | null)[] = [];
  fakeApi({
    'GET /api/me': () => [200, makeMe({ friends })],
    'GET /api/users': ({ url }) => {
      searches.push(url.searchParams.get('search'));
      return [200, { items: [bob], total: 1 }];
    },
    'PUT /api/me/friends/2': () => {
      friends = [bob];
      return [204];
    },
  });
  const user = renderApp('/people');

  await user.type(await screen.findByLabelText('Search people'), ' jo ');
  await user.click(screen.getByRole('button', { name: 'Search' }));
  await waitFor(() => expect(searches).toContain('jo'));

  await user.click(await screen.findByRole('button', { name: 'Add friend' }));
  expect(await screen.findByRole('button', { name: 'Remove friend' })).toBeVisible();
});

test('a friend can be removed', async () => {
  let friends = [bob];
  const calls = fakeApi({
    'GET /api/me': () => [200, makeMe({ friends })],
    'GET /api/users': () => [200, { items: [bob], total: 1 }],
    'DELETE /api/me/friends/2': () => {
      friends = [];
      return [204];
    },
  });
  const user = renderApp('/people');

  await user.click(await screen.findByRole('button', { name: 'Remove friend' }));

  expect(await screen.findByRole('button', { name: 'Add friend' })).toBeVisible();
  expect(calls.map((call) => call.route)).toContain('DELETE /api/me/friends/2');
});

test('blocking someone hides them from the list and says so', async () => {
  let people = [bob];
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'GET /api/users': () => [200, { items: people, total: people.length }],
    'PUT /api/me/blocked/2': () => {
      people = [];
      return [204];
    },
  });
  const user = renderApp('/people');

  await user.click(await screen.findByRole('button', { name: 'Block' }));

  expect(await screen.findByText('bob was blocked.')).toBeVisible();
  expect(await screen.findByText('No people found.')).toBeVisible();
  expect(screen.queryByText('bob', { selector: 'span' })).not.toBeInTheDocument();
});

test('blocking the only person on the last page goes back one page', async () => {
  // Six people per page: the first page is full and "last" is alone on page 2.
  const firstPage = Array.from({ length: 6 }, (_, i) => ({ id: 10 + i, username: `user${i}` }));
  let lastBlocked = false;
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'GET /api/users': ({ url }) => {
      const total = lastBlocked ? 6 : 7;
      if (url.searchParams.get('offset') === '0') return [200, { items: firstPage, total }];
      return [200, { items: lastBlocked ? [] : [{ id: 99, username: 'last' }], total }];
    },
    'PUT /api/me/blocked/99': () => {
      lastBlocked = true;
      return [204];
    },
  });
  const user = renderApp('/people');

  await user.click(await screen.findByRole('button', { name: 'Next' }));
  expect(await screen.findByText('Page 2 of 2')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Block' }));

  expect(await screen.findByText('user0')).toBeVisible();
  expect(screen.queryByText('No people found.')).not.toBeInTheDocument();
});
