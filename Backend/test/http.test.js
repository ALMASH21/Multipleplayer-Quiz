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
