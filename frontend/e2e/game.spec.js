import { test, expect } from '@playwright/test';
import { TOPIC, createRoomAsHost, joinAsPlayer } from './helpers.js';

const BACKEND_ORIGIN = 'http://127.0.0.1:4101';

test.describe('Live multiplayer game', () => {
  test('host generates a quiz, a player joins and answers every question, and results are saved', async ({ browser, request }) => {
    test.setTimeout(120_000);

    const hostContext = await browser.newContext();
    const playerContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const host = await hostContext.newPage();
    const player = await playerContext.newPage();

    const pageErrors = [];
    host.on('pageerror', (error) => pageErrors.push(`host: ${error.message}`));
    player.on('pageerror', (error) => pageErrors.push(`player: ${error.message}`));

    try {
      // 1. Host creates a 2-question quiz through the real AI generation flow.
      const roomCode = await createRoomAsHost(host, { questionCount: 2 });
      expect(roomCode).toMatch(/^[A-Z0-9]{6}$/);

      // 2. Player joins from a phone-sized viewport; host lobby updates live.
      await joinAsPlayer(player, roomCode, 'Ada');
      await expect(host.getByText('Ada', { exact: true })).toBeVisible();
      await expect(host.getByText('Quiz on deck')).toBeVisible();
      await expect(host.getByText(TOPIC).first()).toBeVisible();
      await expect(host.getByText('2 questions')).toBeVisible();

      // 3. Host starts the quiz; both clients route to their game screens.
      await host.getByRole('button', { name: 'Start quiz' }).click();
      await expect(host).toHaveURL(/\/host\/game$/);
      await expect(player).toHaveURL(/\/play\/game$/);

      // 4. Round 1: correct answer for question 1 is "Right answer 1".
      await expect(player.getByRole('heading', { name: `Mock Q1 about ${TOPIC}?` })).toBeVisible();
      await expect(player.getByText('Question 1 of 2')).toBeVisible();
      await expect(player.getByRole('button', { name: /Wrong B 1/ })).toBeVisible();

      await player.getByRole('button', { name: /Right answer 1/ }).click();

      // With a single connected player the server auto-reveals at once.
      await expect(player.getByRole('heading', { name: 'Nailed it!' })).toBeVisible();
      await expect(host.getByText('Correct answer').first()).toBeVisible();
      await expect(host.getByText('Answer split')).toBeVisible();

      // 5. Server advances to question 2 after its reveal delay.
      await expect(player.getByRole('heading', { name: `Mock Q2 about ${TOPIC}?` })).toBeVisible({ timeout: 15_000 });
      await expect(player.getByText('Question 2 of 2')).toBeVisible();

      await player.getByRole('button', { name: /Right answer 2/ }).click();
      await expect(player.getByRole('heading', { name: 'Nailed it!' })).toBeVisible();

      // 6. After the last reveal the game finishes and both land on results.
      await expect(player).toHaveURL(/\/results$/, { timeout: 15_000 });
      await expect(host).toHaveURL(/\/results$/);
      await expect(player.getByRole('heading', { name: 'That\u2019s a wrap.' })).toBeVisible();
      await expect(host.getByRole('heading', { name: 'That\u2019s a wrap.' })).toBeVisible();
      await expect(host.getByText('Ada').first()).toBeVisible();
      await expect(host.getByText('1 player finished the quiz')).toBeVisible();
      await expect(player.getByText('Ada').first()).toBeVisible();

      // 7. The finished game was persisted to MongoDB and is served by the results API.
      const resultsResponse = await request.get(`${BACKEND_ORIGIN}/api/rooms/${roomCode}/results`);
      expect(resultsResponse.status()).toBe(200);
      const results = await resultsResponse.json();
      expect(results.roomCode).toBe(roomCode);
      expect(results.topic).toBe(TOPIC);
      expect(results.reason).toBe('completed');
      expect(typeof results.endedAt).toBe('string');
      expect(results.leaderboard).toHaveLength(1);
      expect(results.leaderboard[0]).toMatchObject({
        rank: 1,
        nickname: 'Ada',
        correctAnswers: 2,
      });
      // 1000 base + speed bonus per correct answer, capped at 500 each.
      expect(results.leaderboard[0].score).toBeGreaterThanOrEqual(2000);
      expect(results.leaderboard[0].score).toBeLessThanOrEqual(3000);

      expect(pageErrors).toEqual([]);
    } finally {
      await hostContext.close();
      await playerContext.close();
    }
  });

  test('a second player can join mid-lobby and both players appear in the reveal standings', async ({ browser }) => {
    test.setTimeout(120_000);

    const hostContext = await browser.newContext();
    const adaContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const graceContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const host = await hostContext.newPage();
    const ada = await adaContext.newPage();
    const grace = await graceContext.newPage();

    try {
      const roomCode = await createRoomAsHost(host, { questionCount: 1 });

      await joinAsPlayer(ada, roomCode, 'Ada');
      await joinAsPlayer(grace, roomCode, 'Grace');

      await expect(host.getByText('Ada', { exact: true })).toBeVisible();
      await expect(host.getByText('Grace', { exact: true })).toBeVisible();
      await expect(host.getByText('2 players in the room')).toBeVisible();

      await host.getByRole('button', { name: 'Start quiz' }).click();
      await expect(ada).toHaveURL(/\/play\/game$/);
      await expect(grace).toHaveURL(/\/play\/game$/);

      // Ada answers correctly, Grace answers wrong. The reveal waits for both.
      await ada.getByRole('button', { name: /Right answer 1/ }).click();
      await expect(ada.getByText('Answer locked. Waiting for the reveal')).toBeVisible();
      await grace.getByRole('button', { name: /Wrong B 1/ }).click();

      await expect(ada.getByRole('heading', { name: 'Nailed it!' })).toBeVisible();
      await expect(grace.getByRole('heading', { name: 'Not this time' })).toBeVisible();

      // Host reveal shows the answer split with both players' answers.
      await expect(host.getByText('2 answers')).toBeVisible();
      await expect(host.getByText('Correct answer').first()).toBeVisible();

      // Single-question quiz finishes straight after the reveal.
      await expect(host).toHaveURL(/\/results$/, { timeout: 15_000 });
      await expect(ada).toHaveURL(/\/results$/);
      await expect(grace).toHaveURL(/\/results$/);
      await expect(host.getByRole('heading', { name: 'That\u2019s a wrap.' })).toBeVisible();

      const resultsResponse = await ada.request.get(`${BACKEND_ORIGIN}/api/rooms/${roomCode}/results`);
      expect(resultsResponse.status()).toBe(200);
      const results = await resultsResponse.json();
      expect(results.reason).toBe('completed');
      expect(results.leaderboard.map((entry) => entry.nickname)).toEqual(['Ada', 'Grace']);
      expect(results.leaderboard[0]).toMatchObject({ rank: 1, nickname: 'Ada', correctAnswers: 1 });
      expect(results.leaderboard[1]).toMatchObject({ rank: 2, nickname: 'Grace', correctAnswers: 0, score: 0 });
    } finally {
      await hostContext.close();
      await adaContext.close();
      await graceContext.close();
    }
  });

  test('host can end a quiz early and the saved result says host_ended', async ({ browser, request }) => {
    test.setTimeout(120_000);

    const hostContext = await browser.newContext();
    const playerContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const host = await hostContext.newPage();
    const player = await playerContext.newPage();

    // HostGame asks for confirmation before ending early.
    host.on('dialog', (dialog) => dialog.accept());

    try {
      const roomCode = await createRoomAsHost(host, { questionCount: 2 });
      await joinAsPlayer(player, roomCode, 'Linus');
      await expect(host.getByText('Linus', { exact: true })).toBeVisible();

      await host.getByRole('button', { name: 'Start quiz' }).click();
      await expect(player.getByRole('heading', { name: `Mock Q1 about ${TOPIC}?` })).toBeVisible();

      await host.getByRole('button', { name: 'End quiz' }).click();
      await expect(host).toHaveURL(/\/results$/);
      await expect(player).toHaveURL(/\/results$/);
      await expect(player.getByRole('heading', { name: 'That\u2019s a wrap.' })).toBeVisible();

      const resultsResponse = await request.get(`${BACKEND_ORIGIN}/api/rooms/${roomCode}/results`);
      expect(resultsResponse.status()).toBe(200);
      const results = await resultsResponse.json();
      expect(results.reason).toBe('host_ended');
      expect(results.leaderboard.map((entry) => entry.nickname)).toEqual(['Linus']);
    } finally {
      await hostContext.close();
      await playerContext.close();
    }
  });
});
