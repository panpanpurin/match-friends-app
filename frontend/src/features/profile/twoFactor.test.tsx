import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { fakeApi, makeMe, unauthenticated } from '../../test/fakeApi';
import { renderApp } from '../../test/renderApp';

const CODES = ['AAAAA-BBBBB', 'CCCCC-DDDDD'];

test('sign-in asks for the code when two-step login is on', async () => {
  let signedIn = false;
  const calls = fakeApi({
    'GET /api/me': () => (signedIn ? [200, makeMe()] : unauthenticated),
    'POST /api/auth/login': () => [200, { two_factor_required: true, user: null }],
    'POST /api/auth/login/two-factor': ({ body }) => {
      if ((body as { code: string }).code !== '123456') {
        return [400, { code: 'invalid_two_factor_code', message: '' }];
      }
      signedIn = true;
      return [200, { id: 1, username: 'carol' }];
    },
  });
  const user = renderApp('/profile');

  await user.type(await screen.findByLabelText('Username'), 'carol');
  await user.type(screen.getByLabelText('Password'), 'secret-password');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));

  const code = await screen.findByLabelText('Authentication code');
  await user.type(code, '000000');
  await user.click(screen.getByRole('button', { name: 'Verify' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('That code is not valid.');

  await user.clear(code);
  await user.type(code, ' 123456 ');
  await user.click(screen.getByRole('button', { name: 'Verify' }));

  expect(await screen.findByRole('heading', { name: 'Profile' })).toBeVisible();
  expect(calls).toContainEqual({
    route: 'POST /api/auth/login/two-factor',
    body: { code: '123456' },
  });
});

test('starting over returns to the password step', async () => {
  fakeApi({
    'GET /api/me': () => unauthenticated,
    'POST /api/auth/login': () => [200, { two_factor_required: true, user: null }],
  });
  const user = renderApp('/login');
  await user.type(await screen.findByLabelText('Username'), 'carol');
  await user.type(screen.getByLabelText('Password'), 'secret-password');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  await user.click(await screen.findByRole('button', { name: 'Start over' }));
  expect(screen.getByLabelText('Password')).toBeVisible();
});

test('turning on shows the QR code, then the recovery codes once', async () => {
  let enabled = false;
  const calls = fakeApi({
    'GET /api/me': () => [200, makeMe({ two_factor_enabled: enabled, recovery_codes_left: 2 })],
    'POST /api/me/two-factor/setup': () => [
      200,
      {
        secret: 'ABCDEFGHABCDEFGH',
        otpauth_uri: 'otpauth://totp/x',
        qr_svg: '<svg></svg>',
      },
    ],
    'POST /api/me/two-factor/enable': () => {
      enabled = true;
      return [200, { recovery_codes: CODES }];
    },
  });
  const user = renderApp('/profile/two-factor');

  await user.type(await screen.findByLabelText('Current password'), 'secret-password');
  await user.click(screen.getByRole('button', { name: 'Turn on' }));

  expect(
    await screen.findByRole('img', {
      name: 'QR code for your authenticator app',
    }),
  ).toBeVisible();
  expect(screen.getByText('ABCD EFGH ABCD EFGH')).toBeVisible();
  await user.type(screen.getByLabelText('Code from the app'), '123456');
  await user.click(screen.getByRole('button', { name: 'Confirm' }));

  const list = await screen.findByRole('list', {
    name: 'Save your recovery codes',
  });
  expect(list).toHaveTextContent('AAAAA-BBBBB');
  expect(calls).toContainEqual({
    route: 'POST /api/me/two-factor/setup',
    body: { password: 'secret-password' },
  });

  await user.click(screen.getByRole('button', { name: 'I saved them' }));
  expect(await screen.findByText('Recovery codes left: 2')).toBeVisible();
  expect(screen.queryByText('AAAAA-BBBBB')).not.toBeInTheDocument();
});

test('turning off needs the password and a code', async () => {
  let enabled = true;
  const calls = fakeApi({
    'GET /api/me': () => [200, makeMe({ two_factor_enabled: enabled, recovery_codes_left: 10 })],
    'POST /api/me/two-factor/disable': () => {
      enabled = false;
      return [204];
    },
  });
  const user = renderApp('/profile/two-factor');

  const turnOff = await screen.findByRole('button', {
    name: 'Turn off two-step login',
  });
  expect(turnOff).toBeDisabled();
  const form = within(screen.getByRole('form', { name: 'Turn off two-step login' }));
  await user.type(form.getByLabelText('Current password'), 'secret-password');
  await user.type(form.getByLabelText('App code or recovery code'), 'AAAAA-BBBBB');
  await user.click(turnOff);

  expect(await screen.findByRole('button', { name: 'Turn on' })).toBeVisible();
  expect(calls).toContainEqual({
    route: 'POST /api/me/two-factor/disable',
    body: { password: 'secret-password', code: 'AAAAA-BBBBB' },
  });
});

test('the profile shows whether two-step login is on', async () => {
  fakeApi({ 'GET /api/me': () => [200, makeMe({ two_factor_enabled: true })] });
  renderApp('/profile');
  expect(await screen.findByText('On')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Manage' })).toHaveAttribute(
    'href',
    '/profile/two-factor',
  );
});

test('other devices can be signed out from the profile', async () => {
  let signedOut = false;
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'POST /api/auth/logout-others': () => {
      signedOut = true;
      return [204];
    },
  });
  const user = renderApp('/profile');
  await user.click(await screen.findByRole('button', { name: 'Sign out of other devices' }));
  expect(await screen.findByText('Every other device was signed out.')).toBeVisible();
  expect(signedOut).toBe(true);
});
