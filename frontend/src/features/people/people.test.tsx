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
