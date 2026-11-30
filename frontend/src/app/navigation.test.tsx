import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { fakeApi, makeMe } from '../test/fakeApi';
import { renderApp } from '../test/renderApp';

test('the phone menu opens, navigates and closes again', async () => {
  fakeApi({
    'GET /api/me': () => [200, makeMe()],
    'GET /api/groups': () => [200, { items: [], total: 0 }],
  });
  const user = renderApp('/profile');
  const toggle = await screen.findByRole('button', { name: 'Open main menu' });

  await user.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  // The desktop links are always in the page; the menu adds a second set.
  const groupLinks = screen.getAllByRole('link', { name: 'Groups' });
  expect(groupLinks).toHaveLength(2);

  await user.click(groupLinks[1] as HTMLElement);
  expect(await screen.findByRole('heading', { name: 'Find groups' })).toBeVisible();
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getAllByRole('link', { name: 'Groups' })).toHaveLength(1);
});

test('an unknown address shows a page with a way home', async () => {
  fakeApi({ 'GET /api/me': () => [200, makeMe()] });
  renderApp('/no/such/page');
  expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
});

test('only administrators see the administration link', async () => {
  fakeApi({ 'GET /api/me': () => [200, makeMe()] });
  const user = renderApp('/profile');
  await user.click(await screen.findByRole('button', { name: /Open user menu/ }));
  const menu = await screen.findByRole('menu');
  expect(within(menu).getByRole('menuitem', { name: 'Your profile' })).toBeVisible();
  expect(within(menu).queryByRole('menuitem', { name: 'Administration' })).not.toBeInTheDocument();
});

test('administrators reach the admin page from the user menu', async () => {
  fakeApi({ 'GET /api/me': () => [200, makeMe({ is_admin: true })] });
  const user = renderApp('/profile');
  await user.click(await screen.findByRole('button', { name: /Open user menu/ }));
  const menu = await screen.findByRole('menu');
  expect(within(menu).getByRole('menuitem', { name: 'Administration' })).toHaveAttribute(
    'href',
    '/admin',
  );
});
