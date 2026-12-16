import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState
} from "react";
import { flushSync } from "react-dom";
import { ApiError, createRoom as createRoomApi, fetchResults } from "../lib/api";
import {
  clearAnswer,
  clearSession,
  loadAnswer,
  loadResults,
  loadSession,
  saveAnswer,
  saveResults,
  saveSession
} from "../lib/storage";
import { emitWithAck, SocketRequestError, socket, waitForConnection } from "../lib/socket";
import { createInitialState, gameReducer } from "./reducer";
const GameContext = createContext(null);
function errorMessage(error, fallback) {
  if (error instanceof SocketRequestError || error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
function GameProvider({ children }) {
  const [state, dispatch] = useReducer(
    gameReducer,
    void 0,
    () => createInitialState(loadSession())
  );
  const [session, setSession] = useState(() => loadSession());
  const sessionRef = useRef(session);
  const stateRef = useRef(state);
  const needsRejoinRef = useRef(false);
  const rejoiningRef = useRef(false);
  const bootstrapStartedRef = useRef(false);
  const answerLockRef = useRef(false);
  const activeRequestsRef = useRef(0);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const applySession = useCallback((next) => {
    sessionRef.current = next;
    setSession(next);
    if (next) saveSession(next);
    else clearSession();
  }, []);
  const beginRequest = useCallback(() => {
    activeRequestsRef.current += 1;
  }, []);
  const endRequest = useCallback(() => {
    activeRequestsRef.current = Math.max(0, activeRequestsRef.current - 1);
  }, []);
  const performRejoin = useCallback(async (current) => {
    if (rejoiningRef.current) return;
    rejoiningRef.current = true;
    beginRequest();
    dispatch({ type: "REJOIN_START" });
    try {
      if (current.role === "host") {
        const hostState = await emitWithAck(
          "host:join",
          { roomCode: current.roomCode, hostToken: current.hostToken },
          12e3
        );
        dispatch({ type: "HOST_STATE", state: hostState });
        if (hostState.phase === "paused") {
          try {
            await emitWithAck(
              "host:resume",
              { roomCode: current.roomCode, hostToken: current.hostToken },
              12e3
            );
          } catch (error) {
            const resumeError = error;
            if (resumeError.code !== "INVALID_GAME_STATE") {
              dispatch({
                type: "SERVER_ERROR",
                payload: { code: resumeError.code, message: resumeError.message }
              });
            }
          }
        }
        if (hostState.phase === "finished") {
          const results = loadResults(current.roomCode) ?? {
            roomCode: current.roomCode,
            reason: hostState.reason ?? "completed",
            leaderboard: hostState.leaderboard,
            endedAt: hostState.endedAt ?? (/* @__PURE__ */ new Date()).toISOString()
          };
          saveResults(current.roomCode, results);
        }
      } else {
        const data = await emitWithAck(
          "player:rejoin",
          { roomCode: current.roomCode, playerToken: current.playerToken },
          12e3
        );
        dispatch({ type: "PLAYER_REJOINED", data, roomCode: current.roomCode });
        if (data.paused) dispatch({ type: "PAUSED", payload: data.paused });
        if (data.reveal) {
          dispatch({
            type: "REJOIN_REVEAL",
            question: data.question,
            reveal: data.reveal,
            leaderboard: data.leaderboard,
            answerIndex: data.question
              ? loadAnswer(current.roomCode, data.question.questionIndex)
              : null
          });
        } else if (data.question) {
          dispatch({
            type: "QUESTION",
            payload: data.question,
            restoredAnswer: loadAnswer(current.roomCode, data.question.questionIndex)
          });
        }
      }
      dispatch({ type: "REJOIN_OK" });
    } catch (error) {
      const requestError = error;
      if (requestError.code === "ROOM_FINISHED") {
        const localResults = loadResults(current.roomCode);
        const results = localResults ?? await fetchResults(current.roomCode).catch(() => null);
        if (results) {
          saveResults(current.roomCode, results);
          dispatch({ type: "FINISHED", payload: results });
          dispatch({ type: "REJOIN_OK" });
          return;
        }
      }
      applySession(null);
      needsRejoinRef.current = false;
      dispatch({
        type: "REJOIN_FAILED",
        message: errorMessage(error, "We could not reconnect you to that room.")
      });
    } finally {
      endRequest();
      rejoiningRef.current = false;
    }
  }, [applySession, beginRequest, endRequest]);
  useEffect(() => {
    const onConnect = () => {
      dispatch({ type: "CONNECTION", status: "connected", error: null });
      const current = sessionRef.current;
      if (current && needsRejoinRef.current) {
        void performRejoin(current);
      }
    };
    const onDisconnect = (reason) => {
      if (reason === "io client disconnect") return;
      const current = sessionRef.current;
      dispatch({
        type: "CONNECTION",
        status: current ? "reconnecting" : "offline",
        error: current ? null : "The connection to the game server closed."
      });
      if (current) needsRejoinRef.current = true;
      if (reason === "io server disconnect") {
        window.setTimeout(() => socket.connect(), 1200);
      }
    };
    const onConnectError = () => {
      const current = sessionRef.current;
      dispatch({
        type: "CONNECTION",
        status: current ? "reconnecting" : "offline",
        error: current ? "The connection dropped. Trying to get you back in\u2026" : "Could not reach the game server. Check that it is running and try again."
      });
    };
    const onReconnectAttempt = () => {
      if (!sessionRef.current) return;
      dispatch({ type: "CONNECTION", status: "reconnecting", error: null });
    };
    const onHostState = (payload) => {
      dispatch({ type: "HOST_STATE", state: payload });
      if (payload.phase === "finished") {
        const results = loadResults(payload.roomCode) ?? {
          roomCode: payload.roomCode,
          reason: payload.reason ?? "completed",
          leaderboard: payload.leaderboard,
          endedAt: payload.endedAt ?? (/* @__PURE__ */ new Date()).toISOString()
        };
        saveResults(payload.roomCode, results);
      }
    };
    const onLobby = (payload) => {
      dispatch({ type: "LOBBY", payload });
    };
    const onQuestion = (payload) => {
      const current = sessionRef.current;
      const restoredAnswer = current?.role === "player" ? loadAnswer(current.roomCode, payload.questionIndex) : null;
      answerLockRef.current = restoredAnswer !== null;
      dispatch({ type: "QUESTION", payload, restoredAnswer });
    };
    const onReveal = (payload) => {
      answerLockRef.current = true;
      dispatch({ type: "REVEAL", payload });
    };
    const onLeaderboard = (payload) => {
      dispatch({ type: "LEADERBOARD", payload });
    };
    const onAnswerCount = (payload) => {
      dispatch({ type: "ANSWER_COUNT", payload });
    };
    const onPaused = (payload) => {
      dispatch({ type: "PAUSED", payload });
    };
    const onFinished = (payload) => {
      saveResults(payload.roomCode, payload);
      clearAnswer(payload.roomCode);
      dispatch({ type: "FINISHED", payload });
    };
    const onKicked = (payload) => {
      const current = sessionRef.current;
      if (!current || current.role !== "player") return;
      needsRejoinRef.current = false;
      answerLockRef.current = false;
      applySession(null);
      dispatch({
        type: "REMOVED",
        message: payload?.message ?? "The host removed you from the room."
      });
      socket.disconnect();
    };
    const onError = (payload) => {
      if (activeRequestsRef.current > 0) return;
      dispatch({ type: "SERVER_ERROR", payload });
    };
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.io.on("reconnect_attempt", onReconnectAttempt);
    socket.on("host:state", onHostState);
    socket.on("room:lobby", onLobby);
    socket.on("game:question", onQuestion);
    socket.on("game:reveal", onReveal);
    socket.on("game:leaderboard", onLeaderboard);
    socket.on("game:answerCount", onAnswerCount);
    socket.on("game:paused", onPaused);
    socket.on("game:finished", onFinished);
    socket.on("player:kicked", onKicked);
    socket.on("game:error", onError);
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.io.off("reconnect_attempt", onReconnectAttempt);
      socket.off("host:state", onHostState);
      socket.off("room:lobby", onLobby);
      socket.off("game:question", onQuestion);
      socket.off("game:reveal", onReveal);
      socket.off("game:leaderboard", onLeaderboard);
      socket.off("game:answerCount", onAnswerCount);
      socket.off("game:paused", onPaused);
      socket.off("game:finished", onFinished);
      socket.off("player:kicked", onKicked);
      socket.off("game:error", onError);
    };
  }, [applySession, performRejoin]);
  useEffect(() => {
    if (bootstrapStartedRef.current) return;
    bootstrapStartedRef.current = true;
    const current = sessionRef.current;
    if (!current) {
      dispatch({ type: "REJOIN_OK" });
      return;
    }
    needsRejoinRef.current = true;
    dispatch({ type: "REJOIN_START" });
    if (socket.connected) {
      void performRejoin(current);
    } else {
      socket.connect();
    }
  }, [performRejoin]);
  useEffect(() => {
    if (state.phase === "question" && state.selectedAnswer === null) {
      answerLockRef.current = false;
    }
  }, [state.phase, state.question?.questionIndex, state.selectedAnswer]);
  const createRoom = useCallback((input) => createRoomApi(input), []);
  const openHostRoom = useCallback(async (created, questions, timePerQuestion) => {
    beginRequest();
    try {
      await waitForConnection();
      const hostState = await emitWithAck(
        "host:join",
        { roomCode: created.roomCode, hostToken: created.hostToken },
        12e3
      );
      if (JSON.stringify(questions) !== JSON.stringify(created.questions)) {
        await emitWithAck(
          "host:updateQuestions",
          { roomCode: created.roomCode, questions },
          12e3
        );
      }
      const nextSession = {
        role: "host",
        roomCode: created.roomCode,
        hostToken: created.hostToken,
        topic: created.topic,
        timePerQuestion,
        questions
      };
      applySession(nextSession);
      needsRejoinRef.current = true;
      dispatch({ type: "HOST_STATE", state: hostState });
      dispatch({ type: "HOST_QUESTIONS", questions });
      dispatch({ type: "HOST_CONFIG", timePerQuestion });
    } finally {
      endRequest();
    }
  }, [applySession, beginRequest, endRequest]);
  const joinRoom = useCallback(async (roomCode, nickname) => {
    beginRequest();
    try {
      await waitForConnection();
      const data = await emitWithAck(
        "player:join",
        { roomCode, nickname },
        12e3
      );
      const nextSession = {
        role: "player",
        roomCode,
        playerId: data.playerId,
        playerToken: data.playerToken,
        nickname: data.nickname
      };
      applySession(nextSession);
      needsRejoinRef.current = true;
      dispatch({ type: "PLAYER_JOINED", data, roomCode });
    } finally {
      endRequest();
    }
  }, [applySession, beginRequest, endRequest]);
  const startGame = useCallback(async () => {
    const current = sessionRef.current;
    if (!current || current.role !== "host") {
      throw new SocketRequestError("NOT_HOST", "Only the host can start the game.");
    }
    beginRequest();
    try {
      await emitWithAck("host:start", { roomCode: current.roomCode }, 12e3);
    } finally {
      endRequest();
    }
  }, [beginRequest, endRequest]);
  const endGame = useCallback(async () => {
    const current = sessionRef.current;
    if (!current || current.role !== "host") {
      throw new SocketRequestError("NOT_HOST", "Only the host can end the game.");
    }
    beginRequest();
    try {
      await emitWithAck("host:end", { roomCode: current.roomCode }, 12e3);
    } finally {
      endRequest();
    }
  }, [beginRequest, endRequest]);
  const revealNow = useCallback(async () => {
    const current = sessionRef.current;
    if (!current || current.role !== "host") {
      throw new SocketRequestError("NOT_HOST", "Only the host can reveal the answer.");
    }
    beginRequest();
    try {
      await emitWithAck("host:reveal", { roomCode: current.roomCode }, 12e3);
    } finally {
      endRequest();
    }
  }, [beginRequest, endRequest]);
  const kickPlayer = useCallback(async (nickname) => {
    const current = sessionRef.current;
    if (!current || current.role !== "host") {
      throw new SocketRequestError("NOT_HOST", "Only the host can remove players.");
    }
    beginRequest();
    try {
      await emitWithAck("host:kick", { roomCode: current.roomCode, nickname }, 12e3);
    } finally {
      endRequest();
    }
  }, [beginRequest, endRequest]);
  const submitAnswer = useCallback(async (answerIndex) => {
    const current = stateRef.current;
    const activeSession = sessionRef.current;
    if (!activeSession || activeSession.role !== "player" || !current.question) return;
    if (answerLockRef.current) return;
    answerLockRef.current = true;
    dispatch({ type: "ANSWER_SUBMIT", answerIndex });
    beginRequest();
    try {
      await emitWithAck(
        "player:answer",
        { roomCode: activeSession.roomCode, answerIndex },
        1e4
      );
      dispatch({ type: "ANSWER_CONFIRMED" });
      saveAnswer(activeSession.roomCode, current.question.questionIndex, answerIndex);
    } catch (error) {
      const requestError = error;
      if (requestError.code === "ANSWER_ALREADY_SUBMITTED") {
        dispatch({ type: "ANSWER_CONFIRMED" });
        saveAnswer(activeSession.roomCode, current.question.questionIndex, answerIndex);
      } else {
        const retryable = [
          "TIMEOUT",
          "CONNECTION_FAILED",
          "CONNECTION_TIMEOUT",
          "NO_RESPONSE"
        ].includes(requestError.code);
        if (retryable) answerLockRef.current = false;
        dispatch({
          type: "ANSWER_ERROR",
          message: errorMessage(requestError, "Your answer could not be confirmed."),
          retryable
        });
      }
    } finally {
      endRequest();
    }
  }, [beginRequest, endRequest]);
  const retryAnswer = useCallback(() => {
    const current = stateRef.current;
    if (current.selectedAnswer === null) return;
    answerLockRef.current = false;
    void submitAnswer(current.selectedAnswer);
  }, [submitAnswer]);
  const leave = useCallback(async () => {
    const current = sessionRef.current;
    answerLockRef.current = false;
    needsRejoinRef.current = false;
    rejoiningRef.current = false;
    flushSync(() => {
      applySession(null);
      dispatch({ type: "RESET" });
    });
    if (current && socket.connected) {
      try {
        await emitWithAck(
          current.role === "host" ? "host:end" : "player:leave",
          { roomCode: current.roomCode },
          1500
        );
      } catch {
      }
    }
    socket.disconnect();
  }, [applySession]);
  const retryConnection = useCallback(() => {
    dispatch({ type: "CONNECTION", status: "connecting", error: null });
    const current = sessionRef.current;
    if (socket.connected) {
      if (current) void performRejoin(current);
      return;
    }
    socket.connect();
  }, [performRejoin]);
  const clearError = useCallback(() => {
    dispatch({ type: "CLEAR_ERROR" });
  }, []);
  const dismissRejoinError = useCallback(() => {
    applySession(null);
    dispatch({ type: "RESET" });
  }, [applySession]);
  const value = useMemo(() => ({
    state,
    createRoom,
    openHostRoom,
    joinRoom,
    startGame,
    endGame,
    revealNow,
    kickPlayer,
    submitAnswer,
    retryAnswer,
    leave,
    retryConnection,
    clearError,
    dismissRejoinError
  }), [
    state,
    createRoom,
    openHostRoom,
    joinRoom,
    startGame,
    endGame,
    revealNow,
    kickPlayer,
    submitAnswer,
    retryAnswer,
    leave,
    retryConnection,
    clearError,
    dismissRejoinError
  ]);
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}
function useGame() {
  const value = useContext(GameContext);
  if (!value) throw new Error("useGame must be used inside GameProvider");
  return value;
}
export {
  GameProvider,
  useGame
};
