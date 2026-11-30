import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { fakeApi, makeMe } from '../../test/fakeApi';
import { renderApp } from '../../test/renderApp';

const dave = { id: 4, username: 'dave' };

function row(label: string) {
  const term = screen.getByText(label, { selector: 'dt' });
  return term.parentElement as HTMLElement;
}

test('the profile lists preferences, friends and groups, or None', async () => {
  fakeApi({
    'GET /api/me': () => [
      200,
      makeMe({
        preferences: [{ id: 1, name: 'Anime' }],
        friends: [dave],
        groups: [{ id: 7, name: 'Otaku Corner' }],
      }),
    ],
  });
  renderApp('/profile');

  expect(await screen.findByText('User ID 1')).toBeVisible();
  expect(within(row('Preferences')).getByText('Anime')).toBeVisible();
  expect(within(row('Friends')).getByText('dave')).toBeVisible();
  expect(within(row('Groups')).getByText('Otaku Corner')).toBeVisible();
  expect(within(row('Blocked')).getByText('None')).toBeVisible();
});

test('a blocked user can be unblocked from the profile', async () => {
  let blocked = [dave];
  const calls = fakeApi({
    'GET /api/me': () => [200, makeMe({ blocked })],
    'DELETE /api/me/blocked/4': () => {
      blocked = [];
      return [204];
    },
  });
  const user = renderApp('/profile');

  await user.click(await screen.findByRole('button', { name: 'Unblock dave' }));

  expect(await within(row('Blocked')).findByText('None')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Unblock dave' })).not.toBeInTheDocument();
  expect(calls.map((call) => call.route)).toContain('DELETE /api/me/blocked/4');
});

test('the security section shows whether two-step login is on', async () => {
  fakeApi({ 'GET /api/me': () => [200, makeMe({ two_factor_enabled: true })] });
  renderApp('/profile');
  expect(await screen.findByText('On')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Manage' })).toHaveAttribute(
    'href',
    '/profile/two-factor',
  );
});

test('other devices can be signed out', async () => {
  const calls = fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'POST /api/auth/logout-others': () => [204],
  });
  const user = renderApp('/profile');

  await user.click(await screen.findByRole('button', { name: 'Sign out of other devices' }));

  expect(await screen.findByText('Every other device was signed out.')).toBeVisible();
  expect(calls.map((call) => call.route)).toContain('POST /api/auth/logout-others');
});

test('a failure to sign out other devices is shown on the page', async () => {
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'POST /api/auth/logout-others': () => [500, { code: 'unknown', message: '' }],
  });
  const user = renderApp('/profile');

  await user.click(await screen.findByRole('button', { name: 'Sign out of other devices' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Try again.');
});
