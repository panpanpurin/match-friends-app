import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { fakeApi, makeMe, unauthenticated } from '../../test/fakeApi';
import { renderApp } from '../../test/renderApp';

test('guests are sent to the login page and back to where they were going', async () => {
  let signedIn = false;
  const calls = fakeApi({
    'GET /api/me': () => (signedIn ? [200, makeMe()] : unauthenticated),
    'POST /api/auth/login': () => {
      signedIn = true;
      return [200, { two_factor_required: false, user: { id: 1, username: 'carol' } }];
    },
  });
  const user = renderApp('/profile');

  await user.type(await screen.findByLabelText('Username'), 'carol');
  await user.type(screen.getByLabelText('Password'), 'secret-password');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));

  expect(await screen.findByRole('heading', { name: 'Profile' })).toBeVisible();
  expect(calls).toContainEqual({
    route: 'POST /api/auth/login',
    body: { username: 'carol', password: 'secret-password' },
  });
  expect(JSON.stringify({ ...localStorage })).not.toContain('secret-password');
});

test('login shows required fields without calling the API', async () => {
  const calls = fakeApi({ 'GET /api/me': () => unauthenticated });
  const user = renderApp('/login');
  await user.click(await screen.findByRole('button', { name: 'Sign in' }));

  expect(screen.getByText('Enter your username.')).toBeVisible();
  expect(screen.getByText('Enter your password.')).toBeVisible();
  expect(calls.map((call) => call.route)).not.toContain('POST /api/auth/login');
});

test('wrong credentials are explained', async () => {
  fakeApi({
    'GET /api/me': () => unauthenticated,
    'POST /api/auth/login': () => [401, { code: 'invalid_credentials', message: '' }],
  });
  const user = renderApp('/login');
  await user.type(await screen.findByLabelText('Username'), 'carol');
  await user.type(screen.getByLabelText('Password'), 'nope');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Wrong username or password.');
});

test('the sign-up limit is explained', async () => {
  fakeApi({
    'GET /api/me': () => unauthenticated,
    'POST /api/auth/register': () => [429, { code: 'too_many_signups', message: '' }],
  });
  const user = renderApp('/register');
  await user.type(await screen.findByLabelText('Username'), 'carol');
  await user.type(screen.getByLabelText('Password'), 'long-enough');
  await user.click(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Too many accounts were created');
});

test('a taken username is explained on sign-up', async () => {
  fakeApi({
    'GET /api/me': () => unauthenticated,
    'POST /api/auth/register': () => [409, { code: 'username_taken', message: '' }],
  });
  const user = renderApp('/register');
  await user.type(await screen.findByLabelText('Username'), 'carol');
  await user.type(screen.getByLabelText('Password'), 'long-enough');
  await user.click(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('That username is already taken.');
});

test('sign-up validates before calling the API', async () => {
  const calls = fakeApi({ 'GET /api/me': () => unauthenticated });
  const user = renderApp('/register');
  await user.type(await screen.findByLabelText('Username'), 'a b');
  await user.type(screen.getByLabelText('Password'), 'short');
  await user.click(screen.getByRole('button', { name: 'Create account' }));
  expect(screen.getByText('Use 3 to 30 letters, numbers or underscores.')).toBeVisible();
  expect(screen.getByText('Use at least 8 characters.')).toBeVisible();
  expect(calls.map((call) => call.route)).not.toContain('POST /api/auth/register');
});

test('signing out returns to the login page, and the next sign-in starts at home', async () => {
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'POST /api/auth/logout': () => [204],
    'POST /api/auth/login': () => [
      200,
      { two_factor_required: false, user: { id: 1, username: 'carol' } },
    ],
  });
  const user = renderApp('/profile');
  await user.click(await screen.findByRole('button', { name: 'Open user menu' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));

  await user.type(await screen.findByLabelText('Username'), 'carol');
  await user.type(screen.getByLabelText('Password'), 'secret-password{Enter}');
  // Home is lazy-loaded, so allow longer than the default 1 s for its chunk.
  expect(
    await screen.findByRole('heading', { name: /Find people who share/ }, { timeout: 5000 }),
  ).toBeVisible();
});

test('an expired session returns to the login page', async () => {
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'GET /api/matches/users': () => unauthenticated,
  });
  renderApp('/matches/people');
  expect(await screen.findByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('the language can be switched and is remembered', async () => {
  fakeApi({ 'GET /api/me': () => unauthenticated });
  const user = renderApp('/login');
  await user.selectOptions(await screen.findByLabelText('Language'), 'Português');

  expect(screen.getByRole('button', { name: 'Entrar' })).toBeVisible();
  expect(document.documentElement.lang).toBe('pt-BR');
  expect(localStorage.getItem('atlax.language')).toBe('pt');
});

test('the login limit is explained', async () => {
  fakeApi({
    'GET /api/me': () => unauthenticated,
    'POST /api/auth/login': () => [429, { code: 'too_many_attempts', message: '' }],
  });
  const user = renderApp('/login');
  await user.type(await screen.findByLabelText('Username'), 'carol');
  await user.type(screen.getByLabelText('Password'), 'nope{Enter}');
  expect(await screen.findByRole('alert')).toHaveTextContent('Too many sign-in attempts.');
});
