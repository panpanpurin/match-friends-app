import { expect, test } from '@playwright/test';
import { matchCard, navLink, signIn, userMenu } from './helpers';

test('a new user signs up, picks preferences and sees matching people', async ({ page }) => {
  const username = `e2e_${Date.now()}`;
  await page.goto('/register');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill('e2e-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(
    page.getByRole('heading', { name: 'Find people who share your tastes!' }),
  ).toBeVisible();

  await page.goto('/preferences');
  await page.getByRole('checkbox', { name: 'Anime' }).check();
  await page.getByRole('checkbox', { name: 'Games' }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Preferences saved.')).toBeVisible();

  await navLink(page, 'People matches').click();
  // Best first: dave likes exactly Anime and Games, alice also likes Music,
  // bob shares only Games out of four.
  const names = page.getByRole('main').getByRole('listitem').getByRole('heading');
  await expect(names.nth(0)).toHaveText('dave');
  await expect(names.nth(1)).toHaveText('alice');
  await expect(names.nth(2)).toHaveText('bob');
  await expect(matchCard(page, 'dave')).toContainText('100% match');
  await expect(matchCard(page, 'alice')).toContainText('66.7% match');
  await expect(matchCard(page, 'bob')).toContainText('25% match');
});

test('signing out ends the session and a wrong password is refused', async ({ page }) => {
  await signIn(page, 'bob');

  await userMenu(page).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto('/profile');
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel('Username').fill('bob');
  await page.getByLabel('Password').fill('not-the-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Wrong username or password.')).toBeVisible();

  // The right password works, and returns to the page asked for before signing in.
  await page.getByLabel('Password').fill('demo12345');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible();
  await expect(userMenu(page)).toContainText('bob');
});
