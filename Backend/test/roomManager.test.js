import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomError, RoomManager } from '../src/services/roomManager.js';

function createHarness({
  maxPlayers = 10,
  reconnectGraceMs = 1000,
  lobbyRoomTtlMs = 60 * 60 * 1000,
} = {}) {
  const events = [];
  const sockets = new Map();
  const persisted = [];
  const io = {
    sockets: { sockets },
    to(roomCode) {
      return {
        emit(event, payload) {
          events.push({ roomCode, event, payload });
        },
      };
    },
  };

  const manager = new RoomManager({
    io,
    generateQuestions: async () => ({
      questions: [
        { text: 'Question 1', options: ['A', 'B', 'C', 'D'], correctIndex: 0 },
        { text: 'Question 2', options: ['A', 'B', 'C', 'D'], correctIndex: 2 },
      ],
    }),
    persistFinishedGame: async (game) => {
      persisted.push(game);
      return game;
    },
    reconnectGraceMs,
    basePoints: 1000,
    speedBonus: 500,
    maxPlayers,
    lobbyRoomTtlMs,
  });

  function addSocket(id) {
    const socket = {
      id,
      joined: new Set(),
      join(roomCode) {
        this.joined.add(roomCode);
      },
      leave(roomCode) {
        this.joined.delete(roomCode);
      },
      emit(event, payload) {
        events.push({ socketId: id, event, payload });
      },
    };
    sockets.set(id, socket);
    return socket;
  }

  return { manager, events, persisted, addSocket };
}

async function openRoom(harness, { timePerQuestion = 5 } = {}) {
  return harness.manager.createRoom({ topic: 'Space', questionCount: 2, timePerQuestion });
}

function joinHost(harness, room, socketId = 'host-1') {
  return harness.manager.joinHost({
    roomCode: room.roomCode,
    hostToken: room.hostToken,
    socketId,
  });
}

function joinPlayer(harness, room, nickname, socketId) {
  return harness.manager.joinPlayer({ roomCode: room.roomCode, nickname, socketId });
}

function snapshot(harness, room) {
  return harness.manager.getRoomSnapshot(harness.manager.rooms.get(room.roomCode));
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

test('a reconnecting player gets the active question back', async (t) => {
  const harness = createHarness({ reconnectGraceMs: 60_000 });
  t.after(() => harness.manager.shutdown());
  harness.addSocket('host-1');
  harness.addSocket('p1');
  harness.addSocket('p1b');

  const room = await openRoom(harness);
  joinHost(harness, room);
  const joined = joinPlayer(harness, room, 'Ada', 'p1');
  harness.manager.startGame({ roomCode: room.roomCode, socketId: 'host-1' });

  harness.manager.handleDisconnect('p1');
  const restored = harness.manager.rejoinPlayer({
    roomCode: room.roomCode,
    playerToken: joined.playerToken,
    socketId: 'p1b',
  });

  assert.equal(restored.phase, 'question');
  assert.equal(restored.nickname, 'Ada');
  assert.equal(restored.question.questionIndex, 0);
  assert.equal(typeof restored.question.endsAt, 'string');
  assert.equal(restored.paused, null);

  await harness.manager.endGame({ roomCode: room.roomCode, socketId: 'host-1' });
});

test('a player rejoining during a reveal gets the question without a timer', async (t) => {
  const harness = createHarness({ reconnectGraceMs: 60_000 });
  t.after(() => harness.manager.shutdown());
  harness.addSocket('host-1');
  harness.addSocket('p1');
  harness.addSocket('p1b');
  harness.addSocket('p2');

  const room = await openRoom(harness);
  joinHost(harness, room);
  const joined = joinPlayer(harness, room, 'Ada', 'p1');
  joinPlayer(harness, room, 'Grace', 'p2');
  harness.manager.startGame({ roomCode: room.roomCode, socketId: 'host-1' });

  harness.manager.handleDisconnect('p1');
  harness.manager.hostReveal({ roomCode: room.roomCode, socketId: 'host-1' });

  const restored = harness.manager.rejoinPlayer({
    roomCode: room.roomCode,
    playerToken: joined.playerToken,
    socketId: 'p1b',
  });

  assert.equal(restored.phase, 'reveal');
  assert.equal(restored.question.questionIndex, 0);
  assert.equal(restored.question.options.length, 4);
  assert.equal(restored.question.endsAt, undefined);
  assert.equal(restored.reveal.correctIndex, 0);
  assert.equal(restored.reveal.optionCounts.length, 4);

  await harness.manager.endGame({ roomCode: room.roomCode, socketId: 'host-1' });
});

test('host snapshot syncs players, counts and lobby state', async (t) => {
  const harness = createHarness();
  t.after(() => harness.manager.shutdown());
  harness.addSocket('host-1');
  harness.addSocket('p1');

  const room = await openRoom(harness);
  const initial = joinHost(harness, room);
  assert.equal(initial.phase, 'lobby');
  assert.equal(initial.playerCount, 0);

  joinPlayer(harness, room, 'Ada', 'p1');
  const synced = joinHost(harness, room);

  assert.equal(synced.roomCode, room.roomCode);
  assert.equal(synced.players.length, 1);
  assert.deepEqual(
    { nickname: synced.players[0].nickname, connected: synced.players[0].connected },
    { nickname: 'Ada', connected: true },
  );
  assert.equal(synced.playerCount, 1);
  assert.equal(synced.connectedCount, 1);
});

test('rejects starting a game with no connected players', async (t) => {
  const harness = createHarness();
  t.after(() => harness.manager.shutdown());
  harness.addSocket('host-1');

  const room = await openRoom(harness);
  joinHost(harness, room);

  assert.throws(
    () => harness.manager.startGame({ roomCode: room.roomCode, socketId: 'host-1' }),
    (error) => error instanceof RoomError && error.code === 'NO_PLAYERS',
  );
});

test('enforces the per-room player cap', async (t) => {
  const harness = createHarness({ maxPlayers: 1 });
  t.after(() => harness.manager.shutdown());
  harness.addSocket('host-1');
  harness.addSocket('p1');
  harness.addSocket('p2');

  const room = await openRoom(harness);
  joinHost(harness, room);
  joinPlayer(harness, room, 'Ada', 'p1');

  assert.throws(
    () => harness.manager.joinPlayer({ roomCode: room.roomCode, nickname: 'Grace', socketId: 'p2' }),
    (error) => error instanceof RoomError && error.code === 'ROOM_FULL',
  );
});

test('a player can leave the lobby and frees their nickname', async (t) => {
  const harness = createHarness();
  t.after(() => harness.manager.shutdown());
  harness.addSocket('host-1');
  harness.addSocket('p1');
  harness.addSocket('p2');

  const room = await openRoom(harness);
  joinHost(harness, room);
  joinPlayer(harness, room, 'Ada', 'p1');

  const result = harness.manager.leavePlayer({ roomCode: room.roomCode, socketId: 'p1' });
  assert.deepEqual(result, { left: true, nickname: 'Ada' });
  assert.equal(snapshot(harness, room).playerCount, 0);

  const rejoined = harness.manager.joinPlayer({
    roomCode: room.roomCode,
    nickname: 'Ada',
    socketId: 'p2',
  });
  assert.equal(rejoined.nickname, 'Ada');
});

test('kicking a player notifies them and removes them from the room', async (t) => {
  const harness = createHarness();
  t.after(() => harness.manager.shutdown());
  harness.addSocket('host-1');
  harness.addSocket('p1');

  const room = await openRoom(harness);
  joinHost(harness, room);
  joinPlayer(harness, room, 'Ada', 'p1');

  harness.manager.kickPlayer({ roomCode: room.roomCode, socketId: 'host-1', nickname: 'ada' });

  assert.equal(snapshot(harness, room).playerCount, 0);
  const kicked = harness.events.find((event) => event.event === 'player:kicked' && event.socketId === 'p1');
  assert.ok(kicked, 'expected a player:kicked event for the removed player');
  assert.equal(kicked.payload.reason, 'host_kicked');

  assert.throws(
    () => harness.manager.kickPlayer({ roomCode: room.roomCode, socketId: 'host-1', nickname: 'Ada' }),
    (error) => error instanceof RoomError && error.code === 'PLAYER_NOT_FOUND',
  );
});

test('revealing answers scores players and publishes the answer split', async (t) => {
  const harness = createHarness();
  t.after(() => harness.manager.shutdown());
  harness.addSocket('host-1');
  harness.addSocket('p1');
  harness.addSocket('p2');
  harness.addSocket('p3');

  const room = await openRoom(harness);
  joinHost(harness, room);
  joinPlayer(harness, room, 'Ada', 'p1');
  joinPlayer(harness, room, 'Grace', 'p2');
  joinPlayer(harness, room, 'Linus', 'p3');
  harness.manager.startGame({ roomCode: room.roomCode, socketId: 'host-1' });

  harness.manager.submitAnswer({ roomCode: room.roomCode, socketId: 'p1', answerIndex: 0 });
  harness.manager.submitAnswer({ roomCode: room.roomCode, socketId: 'p2', answerIndex: 1 });
  assert.equal(harness.manager.rooms.get(room.roomCode).phase, 'question');
  harness.manager.hostReveal({ roomCode: room.roomCode, socketId: 'host-1' });

  const state = snapshot(harness, room);
  assert.equal(state.phase, 'reveal');
  assert.deepEqual(state.reveal.optionCounts, [1, 1, 0, 0]);
  assert.equal(state.leaderboard[0].nickname, 'Ada');
  assert.equal(state.leaderboard[0].correctAnswers, 1);
  assert.ok(state.leaderboard[0].score >= 1000);

  const revealEvent = harness.events.find((event) => event.event === 'game:reveal');
  assert.deepEqual(revealEvent.payload.optionCounts, [1, 1, 0, 0]);

  await harness.manager.endGame({ roomCode: room.roomCode, socketId: 'host-1' });
});

test('disconnecting the last unanswered player reveals the question early', async (t) => {
  const harness = createHarness();
  t.after(() => harness.manager.shutdown());
  harness.addSocket('host-1');
  harness.addSocket('p1');
  harness.addSocket('p2');

  const room = await openRoom(harness);
  joinHost(harness, room);
  joinPlayer(harness, room, 'Ada', 'p1');
  joinPlayer(harness, room, 'Grace', 'p2');
  harness.manager.startGame({ roomCode: room.roomCode, socketId: 'host-1' });

  harness.manager.submitAnswer({ roomCode: room.roomCode, socketId: 'p1', answerIndex: 0 });
  harness.manager.handleDisconnect('p2');

  assert.equal(harness.manager.rooms.get(room.roomCode).phase, 'reveal');
  const answerCount = harness.events.filter((event) => event.event === 'game:answerCount').at(-1);
  assert.equal(answerCount.payload.playerCount, 1);

  await harness.manager.endGame({ roomCode: room.roomCode, socketId: 'host-1' });
});

test('host disconnect pauses the game and reconnecting resumes it', async (t) => {
  const harness = createHarness({ reconnectGraceMs: 60_000 });
  t.after(() => harness.manager.shutdown());
  harness.addSocket('host-1');
  harness.addSocket('host-2');
  harness.addSocket('p1');

  const room = await openRoom(harness);
  joinHost(harness, room);
  joinPlayer(harness, room, 'Ada', 'p1');
  harness.manager.startGame({ roomCode: room.roomCode, socketId: 'host-1' });

  harness.manager.handleDisconnect('host-1');
  assert.equal(harness.manager.rooms.get(room.roomCode).phase, 'paused');
  const paused = harness.events.find((event) => event.event === 'game:paused');
  assert.equal(paused.payload.reason, 'host_disconnected');

  joinHost(harness, room, 'host-2');
  harness.manager.resumeGame({ roomCode: room.roomCode, socketId: 'host-2' });
  assert.equal(harness.manager.rooms.get(room.roomCode).phase, 'question');

  await harness.manager.endGame({ roomCode: room.roomCode, socketId: 'host-2' });
});

test('host ending a game persists results and notifies the room', async (t) => {
  const harness = createHarness();
  t.after(() => harness.manager.shutdown());
  harness.addSocket('host-1');
  harness.addSocket('p1');

  const room = await openRoom(harness);
  joinHost(harness, room);
  joinPlayer(harness, room, 'Ada', 'p1');
  harness.manager.startGame({ roomCode: room.roomCode, socketId: 'host-1' });

  await harness.manager.endGame({ roomCode: room.roomCode, socketId: 'host-1' });
  await harness.manager.rooms.get(room.roomCode).savePromise;

  assert.equal(harness.persisted.length, 1);
  assert.equal(harness.persisted[0].reason, 'host_ended');
  assert.equal(harness.persisted[0].players.length, 1);

  const finished = harness.events.find((event) => event.event === 'game:finished');
  assert.equal(finished.payload.reason, 'host_ended');
  assert.equal(finished.payload.roomCode, room.roomCode);

  const finalState = snapshot(harness, room);
  assert.equal(finalState.phase, 'finished');
  assert.equal(finalState.reason, 'host_ended');
  assert.equal(typeof finalState.endedAt, 'string');
});

test('orphan lobby rooms are removed after the TTL', async (t) => {
  const harness = createHarness({ lobbyRoomTtlMs: 20 });
  t.after(() => harness.manager.shutdown());

  const room = await openRoom(harness);
  assert.equal(harness.manager.rooms.has(room.roomCode), true);

  await delay(50);
  assert.equal(harness.manager.rooms.has(room.roomCode), false);
});
