import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createApp } from '../src/app.js';

async function startTestServer(t, app) {
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

test('rejects invalid room settings before invoking room creation', async (t) => {
  let createRoomCalled = false;
  const app = createApp({
    roomManager: {
      createRoom: async () => {
        createRoomCalled = true;
        return {};
      },
    },
    corsOrigins: [],
  });
  const baseUrl = await startTestServer(t, app);

  const response = await fetch(`${baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic: 'space', questionCount: 0, timePerQuestion: 20 }),
  });

  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, 'INVALID_PAYLOAD');
  assert.equal(createRoomCalled, false);
});

test('maps malformed JSON request bodies to a clear client error', async (t) => {
  const app = createApp({ roomManager: {}, corsOrigins: [] });
  const baseUrl = await startTestServer(t, app);

  const response = await fetch(`${baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"topic":',
  });

  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, 'INVALID_JSON');
});

test('returns stored results for a finished room, ranked by score', async (t) => {
  const app = createApp({
    roomManager: {},
    corsOrigins: [],
    findCompletedGame: async (roomCode) => ({
      roomCode,
      topic: 'Space',
      reason: 'host_ended',
      players: [
        { nickname: 'Ada', score: 900, correctAnswers: 1 },
        { nickname: 'Grace', score: 1200, correctAnswers: 2 },
        { nickname: 'Linus', score: 900, correctAnswers: 1 },
      ],
      endedAt: new Date('2026-01-02T03:04:05.000Z'),
    }),
  });
  const baseUrl = await startTestServer(t, app);

  const response = await fetch(`${baseUrl}/api/rooms/ABC123/results`);

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.roomCode, 'ABC123');
  assert.equal(body.topic, 'Space');
  assert.equal(body.reason, 'host_ended');
  assert.equal(body.endedAt, '2026-01-02T03:04:05.000Z');
  assert.deepEqual(body.leaderboard.map((entry) => entry.nickname), ['Grace', 'Ada', 'Linus']);
  assert.deepEqual(body.leaderboard.map((entry) => entry.rank), [1, 2, 3]);
});

test('returns 404 when a finished room has no stored results', async (t) => {
  const app = createApp({
    roomManager: {},
    corsOrigins: [],
    findCompletedGame: async () => null,
  });
  const baseUrl = await startTestServer(t, app);

  const response = await fetch(`${baseUrl}/api/rooms/ZZZ999/results`);

  assert.equal(response.status, 404);
  assert.equal((await response.json()).error.code, 'RESULTS_NOT_FOUND');
});

test('rejects malformed room codes on the results endpoint', async (t) => {
  const app = createApp({ roomManager: {}, corsOrigins: [] });
  const baseUrl = await startTestServer(t, app);

  const response = await fetch(`${baseUrl}/api/rooms/nope/results`);

  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, 'INVALID_PAYLOAD');
});
