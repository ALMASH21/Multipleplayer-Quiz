import assert from "node:assert/strict";
import test from "node:test";
import { createInitialState, gameReducer } from "../src/game/reducer.js";

const PLAYER_SESSION = {
  role: "player",
  roomCode: "ABC123",
  playerId: "p1",
  playerToken: "t".repeat(40),
  nickname: "PixelPilot",
};

const HOST_SESSION = {
  role: "host",
  roomCode: "ABC123",
  hostToken: "t".repeat(40),
  topic: "space",
  timePerQuestion: 20,
  questions: [],
};

const QUESTION = {
  questionIndex: 0,
  questionCount: 2,
  text: "Which planet is the Red Planet?",
  options: ["Venus", "Mars", "Jupiter", "Mercury"],
  timePerQuestion: 20,
  endsAt: "2026-12-05T12:00:00.000Z",
};

const LEADERBOARD = [{ rank: 1, nickname: "PixelPilot", score: 1500, correctAnswers: 1 }];

test("initial state derives identity from a saved session", () => {
  const idle = createInitialState(null);
  assert.equal(idle.connection, "idle");
  assert.equal(idle.bootstrapped, true);
  assert.equal(idle.role, null);

  const player = createInitialState(PLAYER_SESSION);
  assert.equal(player.connection, "connecting");
  assert.equal(player.bootstrapped, false);
  assert.equal(player.role, "player");
  assert.equal(player.nickname, "PixelPilot");
  assert.equal(player.topic, null);

  const host = createInitialState(HOST_SESSION);
  assert.equal(host.role, "host");
  assert.equal(host.nickname, null);
  assert.equal(host.topic, "space");
  assert.equal(host.timePerQuestion, 20);
});

test("LOBBY flattens player objects into nicknames", () => {
  const state = gameReducer(createInitialState(null), {
    type: "LOBBY",
    payload: {
      roomCode: "ABC123",
      topic: "space",
      phase: "lobby",
      players: [{ nickname: "A" }, { nickname: "B" }],
    },
  });

  assert.deepEqual(state.players, ["A", "B"]);
  assert.equal(state.playerCount, 2);
  assert.equal(state.paused, null);
});

test("HOST_STATE keeps the first finished payload and clears lobby leftovers", () => {
  const started = gameReducer(createInitialState(HOST_SESSION), {
    type: "HOST_STATE",
    state: { roomCode: "ABC123", topic: "space", phase: "lobby", playerCount: 0, leaderboard: [] },
  });
  assert.equal(started.phase, "lobby");

  const finished = gameReducer(started, {
    type: "HOST_STATE",
    state: { roomCode: "ABC123", topic: "space", phase: "finished", playerCount: 1, leaderboard: LEADERBOARD },
  });
  assert.equal(finished.phase, "finished");
  assert.equal(finished.finished.reason, "completed");
  assert.deepEqual(finished.finished.leaderboard, LEADERBOARD);
});

test("a new QUESTION resets the answer and records the score baseline", () => {
  let state = createInitialState(PLAYER_SESSION);
  state = { ...state, leaderboard: [{ ...LEADERBOARD[0], score: 1000 }] };

  state = gameReducer(state, { type: "QUESTION", payload: QUESTION });
  assert.equal(state.phase, "question");
  assert.equal(state.reveal, null);
  assert.equal(state.selectedAnswer, null);
  assert.equal(state.answerStatus, "idle");
  assert.equal(state.scoreBefore, 1000);
  assert.equal(state.scoreBaselineKnown, true);
});

test("a repeated QUESTION event preserves the selected answer", () => {
  let state = createInitialState(PLAYER_SESSION);
  state = gameReducer(state, { type: "QUESTION", payload: QUESTION });
  state = gameReducer(state, { type: "ANSWER_SUBMIT", answerIndex: 1 });
  state = gameReducer(state, {
    type: "QUESTION",
    payload: { ...QUESTION, endsAt: "2026-12-05T12:00:05.000Z" },
  });

  assert.equal(state.selectedAnswer, 1);
  assert.equal(state.answerStatus, "submitting");
});

test("a restored answer starts confirmed", () => {
  const state = gameReducer(createInitialState(PLAYER_SESSION), {
    type: "QUESTION",
    payload: QUESTION,
    restoredAnswer: 2,
  });

  assert.equal(state.selectedAnswer, 2);
  assert.equal(state.answerStatus, "confirmed");
});

test("answer lifecycle: submit, confirm, and error", () => {
  let state = createInitialState(PLAYER_SESSION);
  state = gameReducer(state, { type: "ANSWER_SUBMIT", answerIndex: 3 });
  assert.equal(state.selectedAnswer, 3);
  assert.equal(state.answerStatus, "submitting");

  state = gameReducer(state, { type: "ANSWER_CONFIRMED" });
  assert.equal(state.answerStatus, "confirmed");

  state = gameReducer(state, { type: "ANSWER_ERROR", message: "Too late", retryable: true });
  assert.equal(state.answerStatus, "error");
  assert.equal(state.answerError, "Too late");
  assert.equal(state.answerRetryable, true);
});

test("REVEAL computes a result with speed points and correctness", () => {
  const state = {
    ...createInitialState(PLAYER_SESSION),
    phase: "question",
    question: QUESTION,
    selectedAnswer: 1,
    scoreBefore: 1000,
    scoreBaselineKnown: true,
    leaderboard: LEADERBOARD,
  };

  const revealed = gameReducer(state, {
    type: "REVEAL",
    payload: { questionIndex: 0, correctIndex: 1 },
  });

  assert.equal(revealed.phase, "reveal");
  assert.deepEqual(revealed.lastResult, {
    questionIndex: 0,
    answerIndex: 1,
    correct: true,
    points: 500,
    totalScore: 1500,
    rank: 1,
  });
});

test("REVEAL for a different question does not fabricate a result", () => {
  const state = {
    ...createInitialState(PLAYER_SESSION),
    phase: "question",
    question: QUESTION,
    selectedAnswer: 1,
    lastResult: null,
  };

  const revealed = gameReducer(state, {
    type: "REVEAL",
    payload: { questionIndex: 1, correctIndex: 2 },
  });

  assert.equal(revealed.phase, "reveal");
  assert.equal(revealed.lastResult, null);
});

test("a wrong answer scores no points", () => {
  const state = {
    ...createInitialState(PLAYER_SESSION),
    phase: "question",
    question: QUESTION,
    selectedAnswer: 0,
    scoreBefore: 1000,
    scoreBaselineKnown: true,
    // The server leaves an incorrect player's score unchanged.
    leaderboard: [{ rank: 1, nickname: "PixelPilot", score: 1000, correctAnswers: 0 }],
  };

  const revealed = gameReducer(state, {
    type: "REVEAL",
    payload: { questionIndex: 0, correctIndex: 1 },
  });

  assert.equal(revealed.lastResult.correct, false);
  assert.equal(revealed.lastResult.points, 0);
});

test("LEADERBOARD refreshes the result after the reveal", () => {
  let state = {
    ...createInitialState(PLAYER_SESSION),
    phase: "question",
    question: QUESTION,
    selectedAnswer: 1,
    scoreBefore: 1000,
    scoreBaselineKnown: true,
    leaderboard: [{ rank: 2, nickname: "PixelPilot", score: 1000, correctAnswers: 0 }],
  };
  state = gameReducer(state, { type: "REVEAL", payload: { questionIndex: 0, correctIndex: 1 } });
  assert.equal(state.lastResult.points, 0);

  state = gameReducer(state, {
    type: "LEADERBOARD",
    payload: { questionIndex: 0, leaderboard: LEADERBOARD },
  });
  assert.equal(state.lastResult.points, 500);
  assert.equal(state.lastResult.rank, 1);
});

test("PAUSED downgrades a submitting answer to an error", () => {
  let state = createInitialState(PLAYER_SESSION);
  state = gameReducer(state, { type: "ANSWER_SUBMIT", answerIndex: 1 });
  state = gameReducer(state, {
    type: "PAUSED",
    payload: { reason: "host_disconnected", reconnectWithinMs: 30000 },
  });

  assert.equal(state.phase, "paused");
  assert.equal(state.answerStatus, "error");
  assert.match(state.answerError, /paused the game/i);
});

test("FINISHED stores results and keeps the last revealed result", () => {
  const state = {
    ...createInitialState(PLAYER_SESSION),
    phase: "reveal",
    reveal: { questionIndex: 0, correctIndex: 1 },
    question: QUESTION,
    selectedAnswer: 1,
    scoreBefore: 1000,
    scoreBaselineKnown: true,
    leaderboard: LEADERBOARD,
    lastResult: { questionIndex: 0, answerIndex: 1, correct: true, points: 500, totalScore: 1500, rank: 1 },
  };

  const finished = gameReducer(state, {
    type: "FINISHED",
    payload: { roomCode: "ABC123", reason: "completed", leaderboard: LEADERBOARD, endedAt: "2026-12-05T12:01:00.000Z" },
  });

  assert.equal(finished.phase, "finished");
  assert.deepEqual(finished.finished.leaderboard, LEADERBOARD);
  assert.equal(finished.lastResult.points, 500);
});

test("REJOIN_FAILED resets everything but keeps a visible error", () => {
  let state = gameReducer(createInitialState(PLAYER_SESSION), {
    type: "PLAYER_JOINED",
    roomCode: "ABC123",
    data: { nickname: "PixelPilot", phase: "lobby", leaderboard: [] },
  });
  state = gameReducer(state, { type: "REJOIN_FAILED", message: "Room not found" });

  assert.equal(state.role, null);
  assert.equal(state.bootstrapped, true);
  assert.equal(state.connection, "offline");
  assert.equal(state.rejoinError, "Room not found");
});

test("RESET returns to a bootstrapped empty state", () => {
  const state = gameReducer(
    { ...createInitialState(PLAYER_SESSION), phase: "finished" },
    { type: "RESET" },
  );

  assert.equal(state.role, null);
  assert.equal(state.phase, null);
  assert.equal(state.bootstrapped, true);
});

test("unknown actions are ignored", () => {
  const state = createInitialState(null);
  assert.equal(gameReducer(state, { type: "NOT_A_THING" }), state);
});

test("HOST_STATE syncs player details, question, reveal and answer counts", () => {
  const state = gameReducer(createInitialState(HOST_SESSION), {
    type: "HOST_STATE",
    state: {
      roomCode: "ABC123",
      topic: "space",
      phase: "reveal",
      playerCount: 2,
      connectedCount: 1,
      players: [
        { id: "p1", nickname: "A", connected: true },
        { id: "p2", nickname: "B", connected: false },
      ],
      leaderboard: LEADERBOARD,
      question: QUESTION,
      reveal: { questionIndex: 0, correctIndex: 1, optionCounts: [1, 2, 0, 0] },
      answerCount: { questionIndex: 0, answeredCount: 2, playerCount: 2 },
      paused: null,
    },
  });

  assert.equal(state.phase, "reveal");
  assert.deepEqual(state.players, ["A", "B"]);
  assert.deepEqual(state.playerDetails, [
    { id: "p1", nickname: "A", connected: true },
    { id: "p2", nickname: "B", connected: false },
  ]);
  assert.equal(state.playerCount, 2);
  assert.equal(state.connectedCount, 1);
  assert.deepEqual(state.reveal.optionCounts, [1, 2, 0, 0]);
  assert.equal(state.answerCount.answeredCount, 2);
});

test("HOST_STATE paused snapshots carry the pause payload", () => {
  const state = gameReducer(createInitialState(HOST_SESSION), {
    type: "HOST_STATE",
    state: {
      roomCode: "ABC123",
      topic: "space",
      phase: "paused",
      playerCount: 1,
      players: [{ id: "p1", nickname: "A", connected: true }],
      leaderboard: LEADERBOARD,
      question: QUESTION,
      reveal: null,
      answerCount: null,
      paused: { reason: "host_disconnected", reconnectWithinMs: 30000, pausedPhase: "question" },
    },
  });

  assert.equal(state.phase, "paused");
  assert.equal(state.paused.pausedPhase, "question");
});

test("LOBBY keeps connection state for each player", () => {
  const state = gameReducer(createInitialState(null), {
    type: "LOBBY",
    payload: {
      roomCode: "ABC123",
      topic: "space",
      phase: "lobby",
      playerCount: 2,
      connectedCount: 1,
      players: [
        { id: "p1", nickname: "A", connected: true },
        { id: "p2", nickname: "B", connected: false },
      ],
    },
  });

  assert.equal(state.connectedCount, 1);
  assert.equal(state.playerDetails[1].connected, false);
  assert.deepEqual(state.players, ["A", "B"]);
});

test("REMOVED clears the session and surfaces the reason", () => {
  const state = gameReducer(createInitialState(PLAYER_SESSION), {
    type: "REMOVED",
    message: "The host removed you from the room.",
  });

  assert.equal(state.role, null);
  assert.equal(state.roomCode, null);
  assert.equal(state.connection, "offline");
  assert.equal(state.bootstrapped, true);
  assert.equal(state.rejoinError, "The host removed you from the room.");
});

test("REVEAL keeps the host answer distribution", () => {
  const state = gameReducer(
    { ...createInitialState(HOST_SESSION), phase: "question", question: QUESTION },
    {
      type: "REVEAL",
      payload: { questionIndex: 0, correctIndex: 1, optionCounts: [3, 1, 0, 2] },
    },
  );

  assert.equal(state.phase, "reveal");
  assert.deepEqual(state.reveal.optionCounts, [3, 1, 0, 2]);
});

test("REJOIN_REVEAL restores the question, reveal, leaderboard and own result", () => {
  const state = gameReducer(createInitialState(PLAYER_SESSION), {
    type: "REJOIN_REVEAL",
    question: QUESTION,
    reveal: { questionIndex: 0, correctIndex: 1, optionCounts: [1, 3, 0, 0] },
    leaderboard: LEADERBOARD,
    answerIndex: 1,
  });

  assert.equal(state.phase, "reveal");
  assert.deepEqual(state.question, QUESTION);
  assert.deepEqual(state.reveal.optionCounts, [1, 3, 0, 0]);
  assert.deepEqual(state.leaderboard, LEADERBOARD);
  assert.equal(state.playerCount, 1);
  assert.equal(state.selectedAnswer, 1);
  assert.equal(state.answerStatus, "confirmed");
  assert.equal(state.paused, null);
  assert.deepEqual(state.lastResult, {
    questionIndex: 0,
    answerIndex: 1,
    correct: true,
    points: null,
    totalScore: 1500,
    rank: 1,
  });
});

test("REJOIN_REVEAL without an own leaderboard entry fabricates no result", () => {
  const state = gameReducer(createInitialState(PLAYER_SESSION), {
    type: "REJOIN_REVEAL",
    question: QUESTION,
    reveal: { questionIndex: 0, correctIndex: 1, optionCounts: [0, 0, 0, 0] },
    leaderboard: [{ rank: 1, nickname: "Someone Else", score: 900, correctAnswers: 0 }],
    answerIndex: null,
  });

  assert.equal(state.phase, "reveal");
  assert.equal(state.selectedAnswer, null);
  assert.equal(state.answerStatus, "idle");
  assert.equal(state.lastResult, null);
});
