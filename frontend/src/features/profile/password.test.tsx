import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { fakeApi, makeMe } from '../../test/fakeApi';
import { renderApp } from '../../test/renderApp';

test('a wrong current password is explained', async () => {
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'PUT /api/me/password': () => [403, { code: 'wrong_password', message: '' }],
  });
  const user = renderApp('/profile/password');

  await user.type(await screen.findByLabelText('Current password'), 'nope');
  await user.type(screen.getByLabelText('New password'), 'long-enough');
  await user.click(screen.getByRole('button', { name: 'Change password' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('The current password is wrong.');
});

test('a new password that is too short is explained without calling the API', async () => {
  const calls = fakeApi({ 'GET /api/me': () => [200, makeMe()] });
  const user = renderApp('/profile/password');

  await user.type(await screen.findByLabelText('Current password'), 'old-password');
  await user.type(screen.getByLabelText('New password'), 'short');
  await user.click(screen.getByRole('button', { name: 'Change password' }));

  expect(screen.getByText('Use at least 8 characters.')).toBeVisible();
  expect(calls.map((call) => call.route)).not.toContain('PUT /api/me/password');
});

test('after changing the password the profile opens and says so', async () => {
  const calls = fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'PUT /api/me/password': () => [204],
  });
  const user = renderApp('/profile/password');

  await user.type(await screen.findByLabelText('Current password'), 'old-password');
  await user.type(screen.getByLabelText('New password'), 'new-password');
  await user.click(screen.getByRole('button', { name: 'Change password' }));

  expect(await screen.findByText('Password changed. Other devices were signed out.')).toBeVisible();
  expect(await screen.findByRole('heading', { name: 'Profile' })).toBeVisible();
  expect(calls.find((call) => call.route === 'PUT /api/me/password')?.body).toEqual({
    current_password: 'old-password',
    new_password: 'new-password',
  });
});
