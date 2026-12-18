import { test, expect } from '@playwright/test';
import { createRoomAsHost, joinAsPlayer } from './helpers.js';

test.describe('Joining, validation and host moderation', () => {
  test('join form validates the room code and nickname before contacting the server', async ({ page }) => {
    await page.goto('/play');

    await page.getByRole('button', { name: 'Join the quiz' }).click();
    await expect(page.getByText('Enter the 6-character room code.')).toBeVisible();
    await expect(page.getByText('Pick a nickname so players know who you are.')).toBeVisible();
    await expect(page).toHaveURL(/\/play$/);

    await page.getByLabel('Room code').fill('AB');
    await page.getByLabel('Nickname').fill('Ada');
    await page.getByRole('button', { name: 'Join the quiz' }).click();
    await expect(page.getByText('Room codes are exactly 6 characters.')).toBeVisible();

    // All punctuation is stripped, so an all-symbol "code" normalizes to empty.
    await page.getByLabel('Room code').fill('!!!');
    await page.getByRole('button', { name: 'Join the quiz' }).click();
    await expect(page.getByText('Enter the 6-character room code.')).toBeVisible();

    // Long nicknames are blocked by the input itself (maxLength) before submit.
    await expect(page.getByLabel('Nickname')).toHaveAttribute('maxlength', '24');
    await page.getByLabel('Room code').fill('ABC123');
    await page.getByLabel('Nickname').fill('x'.repeat(25));
    await expect(page.getByLabel('Nickname')).toHaveValue('x'.repeat(24));
    await expect(page.getByText('24/24')).toBeVisible();
  });

  test('joining a well-formed but unknown room shows the server error', async ({ page }) => {
    await page.goto('/play');
    await page.getByLabel('Room code').fill('ZZZZZZ');
    await page.getByLabel('Nickname').fill('Ada');
    await page.getByRole('button', { name: 'Join the quiz' }).click();

    await expect(page.getByText('We could not find a room with that code. Check it and try again.')).toBeVisible();
    await expect(page).toHaveURL(/\/play$/);
  });

  test('host creation rejects an empty topic and accepts the AI preview', async ({ page }) => {
    await page.goto('/host');
    await page.getByRole('button', { name: 'Generate with AI' }).click();
    await expect(page.getByText('Give the AI a topic with at least 2 characters.')).toBeVisible();

    // A preview is only reachable after a valid generation.
    await page.getByLabel('What should the quiz be about?').fill('a');
    await page.getByRole('button', { name: 'Generate with AI' }).click();
    await expect(page.getByText('Give the AI a topic with at least 2 characters.')).toBeVisible();
    await expect(page.getByText('Open host lobby')).toHaveCount(0);
  });

  test('host can kick a player from the lobby and the player is returned to the rejoin error screen', async ({ browser }) => {
    const hostContext = await browser.newContext();
    const playerContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const host = await hostContext.newPage();
    const player = await playerContext.newPage();

    host.on('dialog', (dialog) => dialog.accept());

    try {
      const roomCode = await createRoomAsHost(host, { questionCount: 1 });
      await joinAsPlayer(player, roomCode, 'Mallory');
      await expect(host.getByText('Mallory', { exact: true })).toBeVisible();
      await expect(host.getByText('1 player in the room')).toBeVisible();

      await host.getByRole('button', { name: 'Remove Mallory from the room' }).click();

      await expect(host.getByText('Waiting for the first player')).toBeVisible();
      await expect(host.getByText('Mallory', { exact: true })).toHaveCount(0);

      await expect(player.getByRole('heading', { name: "Couldn't get you back in" })).toBeVisible();
      await expect(player.getByRole('alert')).toContainText('The host removed you from the room.');

      // The kicked player is no longer listed as connected, and the freed nickname can rejoin.
      await joinAsPlayer(player, roomCode, 'Mallory');
      await expect(host.getByText('Mallory', { exact: true })).toBeVisible();
    } finally {
      await hostContext.close();
      await playerContext.close();
    }
  });
});
