import { expect, type Page } from '@playwright/test';

/** Password of the demo accounts created by `prepare_db.py`. */
export const DEMO_PASSWORD = 'demo12345';

export async function signIn(page: Page, username: string, password = DEMO_PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(userMenu(page)).toContainText(username);
}

export function userMenu(page: Page) {
  return page.getByRole('button', { name: 'Open user menu' });
}

/** A link in the top navigation bar (the home page repeats some of them). */
export function navLink(page: Page, name: string) {
  return page.getByRole('navigation').getByRole('link', { name, exact: true });
}

/** The card of one person or group on a matches page. */
export function matchCard(page: Page, name: string) {
  return page
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name, exact: true }) });
}
