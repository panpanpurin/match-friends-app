import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signIn, userMenu } from './helpers';

// Automated checks with axe-core against WCAG 2.2 A and AA, plus axe's best practices.
// They catch missing labels, low contrast, broken ARIA and similar problems, but not
// everything: keyboard flow and screen reader wording still need a person to try them.
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

/** Every page is checked and all problems are reported together, not only the first. */
async function expectNoViolations(page: Page, label: string, only?: string) {
  const builder = new AxeBuilder({ page }).withTags(TAGS);
  if (only) builder.include(only);
  const { violations } = await builder.analyze();
  const problems = violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    help: v.help,
    elements: v.nodes.map((node) => node.target.join(' ')),
  }));
  expect.soft(problems, `accessibility problems on ${label}`).toEqual([]);
}

/** Pages load their data after the first render; scan once the page heading is there. */
async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
}

test('the sign-in and sign-up pages have no accessibility problems', async ({ page }) => {
  for (const path of ['/login', '/register']) {
    await open(page, path);
    await expectNoViolations(page, path);
  }
});

test('the signed-in pages have no accessibility problems', async ({ page }) => {
  // The admin sees every page, including the admin page.
  await signIn(page, 'admin');
  for (const path of [
    '/',
    '/matches/people',
    '/matches/groups',
    '/people',
    '/groups',
    '/chat',
    '/preferences',
    '/profile',
    '/profile/password',
    '/profile/two-factor',
    '/admin',
  ]) {
    await open(page, path);
    await expectNoViolations(page, path);
  }

  await userMenu(page).click();
  await expect(page.getByRole('menu')).toBeVisible();
  // While the menu is open the rest of the page is hidden from screen readers on purpose,
  // so only the menu itself is checked.
  await expectNoViolations(page, 'the open user menu', '[role="menu"]');
});

test('the mobile menu has no accessibility problems', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, 'admin');
  await open(page, '/');
  await page.getByRole('button', { name: 'Open main menu' }).click();
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Chat' })).toBeVisible();
  await expectNoViolations(page, 'the open mobile menu');
});
