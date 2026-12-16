function createInitialState(session) {
  return {
    connection: session ? "connecting" : "idle",
    connectionError: null,
    bootstrapped: !session,
    role: session?.role ?? null,
    nickname: session?.role === "player" ? session.nickname : null,
    roomCode: session?.roomCode ?? null,
    topic: session?.role === "host" ? session.topic : null,
    timePerQuestion: session?.role === "host" ? session.timePerQuestion : null,
    phase: null,
    players: [],
    playerDetails: [],
    playerCount: 0,
    connectedCount: 0,
    question: null,
    reveal: null,
    leaderboard: [],
    answerCount: null,
    selectedAnswer: null,
    answerStatus: "idle",
    answerError: null,
    answerRetryable: false,
    lastResult: null,
    finished: null,
    paused: null,
    error: null,
    hostQuestions: session?.role === "host" ? session.questions : null,
    rejoinError: null,
    scoreBefore: 0,
    scoreBaselineKnown: false
  };
}
function ownEntry(leaderboard, nickname) {
  if (!nickname) return void 0;
  return leaderboard.find((entry) => entry.nickname === nickname);
}
function withResult(state, questionIndex, leaderboard) {
  if (!state.nickname || state.question?.questionIndex !== questionIndex) return state.lastResult;
  const own = ownEntry(leaderboard, state.nickname);
  if (!own) return state.lastResult;
  const answerIndex = state.selectedAnswer;
  const correct = answerIndex !== null && state.reveal ? answerIndex === state.reveal.correctIndex : false;
  const points = state.scoreBaselineKnown ? Math.max(0, own.score - state.scoreBefore) : null;
  return {
    questionIndex,
    answerIndex,
    correct,
    points,
    totalScore: own.score,
    rank: own.rank
  };
}
function normalizePlayers(players) {
  if (!Array.isArray(players)) return [];
  return players
    .map((player) => {
      if (typeof player === "string") return { nickname: player, connected: true };
      if (!player || typeof player !== "object" || typeof player.nickname !== "string") return null;
      return {
        id: typeof player.id === "string" ? player.id : void 0,
        nickname: player.nickname,
        connected: player.connected !== false
      };
    })
    .filter(Boolean);
}
function withDetails(details, fallbackCount = 0) {
  const normalized = normalizePlayers(details);
  return {
    playerDetails: normalized,
    players: normalized.map((player) => player.nickname),
    playerCount: normalized.length > 0 ? normalized.length : fallbackCount,
    connectedCount: normalized.filter((player) => player.connected).length
  };
}
function gameReducer(state, action) {
  switch (action.type) {
    case "CONNECTION":
      return {
        ...state,
        connection: action.status,
        connectionError: action.error === void 0 ? state.connectionError : action.error
      };
    case "HOST_STATE": {
      const snapshot = action.state;
      const details = Array.isArray(snapshot.players)
        ? normalizePlayers(snapshot.players)
        : state.playerDetails;
      const playerCount = Number.isInteger(snapshot.playerCount)
        ? snapshot.playerCount
        : details.length;
      const next = {
        ...state,
        role: "host",
        roomCode: snapshot.roomCode,
        topic: snapshot.topic,
        phase: snapshot.phase,
        players: details.map((player) => player.nickname),
        playerDetails: details,
        playerCount,
        connectedCount: Number.isInteger(snapshot.connectedCount)
          ? snapshot.connectedCount
          : details.filter((player) => player.connected).length,
        leaderboard: snapshot.leaderboard ?? state.leaderboard,
        connectionError: null
      };
      if (Object.prototype.hasOwnProperty.call(snapshot, "question")) next.question = snapshot.question;
      if (Object.prototype.hasOwnProperty.call(snapshot, "reveal")) next.reveal = snapshot.reveal;
      if (Object.prototype.hasOwnProperty.call(snapshot, "answerCount")) next.answerCount = snapshot.answerCount;
      if (Object.prototype.hasOwnProperty.call(snapshot, "paused")) next.paused = snapshot.paused;
      if (snapshot.phase === "finished") {
        next.finished = state.finished ?? {
          roomCode: snapshot.roomCode,
          reason: snapshot.reason ?? "completed",
          leaderboard: snapshot.leaderboard ?? state.leaderboard,
          endedAt: snapshot.endedAt ?? new Date().toISOString()
        };
        next.paused = null;
      }
      if (snapshot.phase === "lobby") {
        next.paused = null;
        next.question = null;
        next.reveal = null;
        next.answerCount = null;
      }
      return next;
    }
    case "PLAYER_JOINED":
      return {
        ...state,
        role: "player",
        roomCode: action.roomCode,
        nickname: action.data.nickname,
        phase: action.data.phase,
        leaderboard: action.data.leaderboard,
        playerCount: Math.max(state.playerCount, action.data.playerCount ?? action.data.leaderboard.length),
        paused: action.data.paused ?? state.paused,
        connectionError: null
      };
    case "PLAYER_REJOINED":
      return {
        ...state,
        role: "player",
        roomCode: action.roomCode,
        nickname: action.data.nickname,
        phase: action.data.phase,
        leaderboard: action.data.leaderboard,
        playerCount: Math.max(state.playerCount, action.data.playerCount ?? action.data.leaderboard.length),
        paused: action.data.paused ?? state.paused,
        connectionError: null
      };
    case "LOBBY": {
      const details = normalizePlayers(action.payload.players);
      return {
        ...state,
        roomCode: action.payload.roomCode,
        topic: action.payload.topic,
        phase: action.payload.phase,
        ...withDetails(details, action.payload.playerCount ?? details.length),
        paused: null,
        answerCount: null
      };
    }
    case "QUESTION": {
      const isSameQuestion = state.question?.questionIndex === action.payload.questionIndex;
      if (isSameQuestion) {
        return {
          ...state,
          phase: "question",
          question: action.payload,
          paused: null
        };
      }
      const own = ownEntry(state.leaderboard, state.nickname);
      const restored = action.restoredAnswer ?? null;
      return {
        ...state,
        phase: "question",
        question: action.payload,
        reveal: null,
        paused: null,
        answerCount: null,
        lastResult: null,
        selectedAnswer: restored,
        answerStatus: restored !== null ? "confirmed" : "idle",
        answerError: null,
        answerRetryable: false,
        scoreBefore: own?.score ?? 0,
        scoreBaselineKnown: Boolean(own)
      };
    }
    case "REVEAL": {
      const revealMatches = state.question?.questionIndex === action.payload.questionIndex;
      const next = {
        ...state,
        phase: "reveal",
        reveal: action.payload,
        paused: null
      };
      if (!revealMatches) return next;
      return {
        ...next,
        lastResult: withResult(next, action.payload.questionIndex, state.leaderboard)
      };
    }
    case "REJOIN_REVEAL": {
      const { question, reveal, leaderboard, answerIndex = null } = action;
      const own = ownEntry(leaderboard, state.nickname);
      return {
        ...state,
        phase: "reveal",
        question,
        reveal,
        leaderboard,
        playerCount: Math.max(state.playerCount, leaderboard.length),
        paused: null,
        answerCount: null,
        selectedAnswer: answerIndex,
        answerStatus: answerIndex !== null ? "confirmed" : "idle",
        answerError: null,
        answerRetryable: false,
        lastResult: own
          ? {
            questionIndex: reveal.questionIndex,
            answerIndex,
            correct: answerIndex !== null && answerIndex === reveal.correctIndex,
            points: null,
            totalScore: own.score,
            rank: own.rank
          }
          : null
      };
    }
    case "LEADERBOARD":
      return {
        ...state,
        leaderboard: action.payload.leaderboard,
        playerCount: Math.max(state.playerCount, action.payload.leaderboard.length),
        lastResult: state.reveal?.questionIndex === action.payload.questionIndex ? withResult(state, action.payload.questionIndex, action.payload.leaderboard) : state.lastResult
      };
    case "ANSWER_COUNT":
      return { ...state, answerCount: action.payload };
    case "ANSWER_SUBMIT":
      return {
        ...state,
        selectedAnswer: action.answerIndex,
        answerStatus: "submitting",
        answerError: null,
        answerRetryable: false
      };
    case "ANSWER_CONFIRMED":
      return {
        ...state,
        answerStatus: "confirmed",
        answerError: null,
        answerRetryable: false
      };
    case "ANSWER_ERROR":
      return {
        ...state,
        answerStatus: "error",
        answerError: action.message,
        answerRetryable: action.retryable
      };
    case "PAUSED":
      return {
        ...state,
        phase: "paused",
        paused: action.payload,
        answerStatus: state.answerStatus === "submitting" ? "error" : state.answerStatus,
        answerError: state.answerStatus === "submitting" ? "The host paused the game while your answer was confirming." : state.answerError
      };
    case "FINISHED":
      return {
        ...state,
        phase: "finished",
        finished: action.payload,
        leaderboard: action.payload.leaderboard,
        playerCount: Math.max(state.playerCount, action.payload.leaderboard.length),
        paused: null,
        answerCount: null,
        lastResult: state.reveal ? withResult(state, state.reveal.questionIndex, action.payload.leaderboard) : state.lastResult
      };
    case "REMOVED":
    case "REJOIN_FAILED":
      return {
        ...createInitialState(null),
        bootstrapped: true,
        connection: "offline",
        rejoinError: action.message
      };
    case "SERVER_ERROR":
      return { ...state, error: action.payload };
    case "CLEAR_ERROR":
      return { ...state, error: null };
    case "REJOIN_START":
      return { ...state, bootstrapped: false, connection: "connecting", rejoinError: null };
    case "REJOIN_OK":
      return {
        ...state,
        bootstrapped: true,
        connection: state.role ? "connected" : state.connection,
        rejoinError: null,
        connectionError: null
      };
    case "CLEAR_REJOIN_ERROR":
      return { ...state, rejoinError: null };
    case "HOST_QUESTIONS":
      return { ...state, hostQuestions: action.questions };
    case "HOST_CONFIG":
      return { ...state, timePerQuestion: action.timePerQuestion };
    case "RESET":
      return { ...createInitialState(null), bootstrapped: true };
    default:
      return state;
  }
}
export {
  createInitialState,
  gameReducer
};
