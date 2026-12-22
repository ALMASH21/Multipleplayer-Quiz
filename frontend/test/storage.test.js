import assert from "node:assert/strict";
import test from "node:test";

class MemoryStorage {
  #store = new Map();

  getItem(key) {
    return this.#store.has(key) ? this.#store.get(key) : null;
  }

  setItem(key, value) {
    this.#store.set(key, String(value));
  }

  removeItem(key) {
    this.#store.delete(key);
  }

  clear() {
    this.#store.clear();
  }
}

globalThis.window = { sessionStorage: new MemoryStorage() };

const {
  clearAnswer,
  clearSession,
  loadAnswer,
  loadLeaderboardSnapshot,
  loadResults,
  loadSession,
  saveAnswer,
  saveLeaderboardSnapshot,
  saveResults,
  saveSession,
  sessionRole,
} = await import("../src/lib/storage.js");

const ROOM = "ABC123";
const TOKEN = "t".repeat(40);
const QUESTIONS = [
  {
    text: "Which planet is the Red Planet?",
    options: ["Venus", "Mars", "Jupiter", "Mercury"],
    correctIndex: 1,
  },
];

function reset() {
  window.sessionStorage.clear();
}

test("host sessions round-trip and report their role", () => {
  reset();
  const session = {
    role: "host",
    roomCode: ROOM,
    hostToken: TOKEN,
    topic: "space",
    timePerQuestion: 20,
    questions: QUESTIONS,
  };

  saveSession(session);
  assert.deepEqual(loadSession(), session);
  assert.equal(sessionRole(), "host");

  clearSession();
  assert.equal(loadSession(), null);
  assert.equal(sessionRole(), null);
});

test("invalid host sessions are discarded", () => {
  reset();
  saveSession({ role: "host", roomCode: "bad", hostToken: TOKEN, topic: "x", timePerQuestion: 20, questions: QUESTIONS });
  assert.equal(loadSession(), null);

  saveSession({ role: "host", roomCode: ROOM, hostToken: "short", topic: "x", timePerQuestion: 20, questions: QUESTIONS });
  assert.equal(loadSession(), null);

  saveSession({ role: "host", roomCode: ROOM, hostToken: TOKEN, topic: "x", timePerQuestion: 20, questions: [] });
  assert.equal(loadSession(), null);
});

test("player sessions require a token and validate the room code", () => {
  reset();
  const session = {
    role: "player",
    roomCode: ROOM,
    playerId: "p1",
    playerToken: TOKEN,
    nickname: "PixelPilot",
  };

  saveSession(session);
  assert.deepEqual(loadSession(), session);

  saveSession({ ...session, roomCode: "NOPE" });
  assert.equal(loadSession(), null);
});

test("garbage JSON is treated as no session", () => {
  reset();
  window.sessionStorage.setItem("quizpop.session.v1", "{not json");
  assert.equal(loadSession(), null);
});

test("answers only restore for the question they belong to", () => {
  reset();
  saveAnswer(ROOM, 2, 3);
  assert.equal(loadAnswer(ROOM, 2), 3);
  assert.equal(loadAnswer(ROOM, 3), null);

  saveAnswer(ROOM, 2, "nope");
  assert.equal(loadAnswer(ROOM, 2), null);

  clearAnswer(ROOM);
  assert.equal(loadAnswer(ROOM, 2), null);
});

test("results are only returned when they have a leaderboard and reason", () => {
  reset();
  const results = { roomCode: ROOM, reason: "completed", leaderboard: [] };
  saveResults(ROOM, results);
  assert.deepEqual(loadResults(ROOM), results);

  saveResults(ROOM, { roomCode: ROOM, reason: "completed" });
  assert.equal(loadResults(ROOM), null);
});

test("leaderboard snapshots round-trip only arrays", () => {
  reset();
  const leaderboard = [{ rank: 1, nickname: "PixelPilot", score: 1500, correctAnswers: 5 }];
  saveLeaderboardSnapshot(ROOM, leaderboard);
  assert.deepEqual(loadLeaderboardSnapshot(ROOM), leaderboard);

  saveLeaderboardSnapshot(ROOM, { nope: true });
  assert.equal(loadLeaderboardSnapshot(ROOM), null);
});
