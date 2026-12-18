import { expect } from '@playwright/test';

export const TOPIC = 'space exploration';
export const DEFAULT_QUESTION_COUNT = 8;

/**
 * Drive the real host screen: fill the topic, step the question count down to
 * `questionCount`, generate questions through the backend + mock OpenAI, then
 * open the host lobby and return the six-character room code.
 */
export async function createRoomAsHost(page, { questionCount = 2, topic = TOPIC } = {}) {
  await page.goto('/host');

  const topicInput = page.getByLabel('What should the quiz be about?');
  await expect(topicInput).toBeVisible();
  await topicInput.fill(topic);

  const decrease = page.getByRole('button', { name: 'Decrease question count' });
  for (let count = DEFAULT_QUESTION_COUNT; count > questionCount; count -= 1) {
    await decrease.click();
  }

  await page.getByRole('button', { name: 'Generate with AI' }).click();

  // The preview renders the generated question text once the backend answers.
  await expect(page.getByText(`Mock Q1 about ${topic}?`).first()).toBeVisible({ timeout: 30_000 });

  await page.getByRole('button', { name: 'Open host lobby' }).click();
  await expect(page).toHaveURL(/\/host\/lobby$/);

  return readRoomCode(page);
}

/** Wait for the host lobby to render a real room code and return it. */
export async function readRoomCode(page) {
  const codeElement = page.locator('[aria-label^="Room code "]').first();
  await expect(codeElement).toBeVisible();
  await expect(codeElement).not.toHaveAttribute('aria-label', 'Room code loading');
  const label = await codeElement.getAttribute('aria-label');
  return label.replace(/^Room code\s+/, '').replace(/\s+/g, '');
}

/** Join through the real /play screen and land in the player lobby. */
export async function joinAsPlayer(page, roomCode, nickname) {
  await page.goto('/play');
  await page.getByLabel('Room code').fill(roomCode);
  await page.getByLabel('Nickname').fill(nickname);
  await page.getByRole('button', { name: 'Join the quiz' }).click();
  await expect(page).toHaveURL(/\/play\/lobby$/);
}
