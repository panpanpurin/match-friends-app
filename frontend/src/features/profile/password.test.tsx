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
