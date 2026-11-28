import { expect, test, type Page } from '@playwright/test';
import { matchCard, navLink, signIn } from './helpers';

async function addFriendAndOpenChat(page: Page, friend: string) {
  await navLink(page, 'People matches').click();
  await matchCard(page, friend).getByRole('button', { name: 'Add friend' }).click();
  await expect(
    matchCard(page, friend).getByRole('button', { name: 'Remove friend' }),
  ).toBeVisible();

  await navLink(page, 'Chat').click();
  await page.getByRole('main').getByRole('link', { name: friend, exact: true }).click();
  return page.getByRole('region', { name: `Conversation with ${friend}` });
}

test('messages reach the other person live, without reloading', async ({ browser }) => {
  // Two separate browsers, each with its own session cookie.
  const alice = await (await browser.newContext()).newPage();
  const dave = await (await browser.newContext()).newPage();
  await signIn(alice, 'alice');
  await signIn(dave, 'dave');

  const aliceThread = await addFriendAndOpenChat(alice, 'dave');
  const daveThread = await addFriendAndOpenChat(dave, 'alice');
  await expect(daveThread.getByText('No messages yet. Say hello!')).toBeVisible();

  await aliceThread.getByLabel('Type your message').fill('Watch party on Friday?');
  await aliceThread.getByRole('button', { name: 'Send' }).click();
  await expect(daveThread.getByText('Watch party on Friday?')).toBeVisible();

  await daveThread.getByLabel('Type your message').fill('Count me in!');
  await daveThread.getByRole('button', { name: 'Send' }).click();
  await expect(aliceThread.getByText('Count me in!')).toBeVisible();
  await expect(aliceThread.getByLabel('Type your message')).toHaveValue('');

  await alice.context().close();
  await dave.context().close();
});
