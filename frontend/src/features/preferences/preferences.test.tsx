import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { fakeApi, makeMe } from '../../test/fakeApi';
import { renderApp } from '../../test/renderApp';

test('preferences are saved as selected', async () => {
  const games = { id: 1, name: 'Games' };
  const music = { id: 2, name: 'Music' };
  const calls = fakeApi({
    'GET /api/me': () => [200, makeMe({ preferences: [games] })],
    'GET /api/preferences': () => [200, [games, music]],
    'PUT /api/me/preferences': () => [204],
  });
  const user = renderApp('/preferences');

  expect(await screen.findByLabelText('Games')).toBeChecked();
  await user.click(screen.getByLabelText('Games'));
  await user.click(screen.getByLabelText('Music'));
  await user.click(screen.getByRole('button', { name: 'Save' }));

  expect(await screen.findByText('Preferences saved.')).toBeVisible();
  expect(calls).toContainEqual({
    route: 'PUT /api/me/preferences',
    body: { preference_ids: [2] },
  });
});
