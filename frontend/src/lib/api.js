import { SERVER_URL } from "./config";
class ApiError extends Error {
  code;
  status;
  constructor(code, message, status = 0) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}
function isQuestion(value) {
  if (!value || typeof value !== "object") return false;
  const question = value;
  return typeof question.text === "string" && Array.isArray(question.options) && question.options.length === 4 && question.options.every((option) => typeof option === "string") && Number.isInteger(question.correctIndex);
}
function isCreateRoomResponse(value) {
  if (!value || typeof value !== "object") return false;
  const response = value;
  return typeof response.roomCode === "string" && /^[A-Z0-9]{6}$/.test(response.roomCode) && typeof response.hostToken === "string" && response.hostToken.length >= 32 && typeof response.topic === "string" && typeof response.questionCount === "number" && Array.isArray(response.questions) && response.questions.length > 0 && response.questions.every(isQuestion);
}
async function createRoom(input) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 75e3);
  try {
    const response = await fetch(`${SERVER_URL}/api/rooms`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: controller.signal
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const error = body?.error;
      throw new ApiError(
        error?.code ?? "REQUEST_FAILED",
        error?.message ?? `The server returned HTTP ${response.status}.`,
        response.status
      );
    }
    if (!isCreateRoomResponse(body)) {
      throw new ApiError(
        "INVALID_RESPONSE",
        "The server returned an unexpected room response. Check the backend version.",
        response.status
      );
    }
    return body;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError(
        "TIMEOUT",
        "Question generation took too long. The AI may be busy \u2014 try again."
      );
    }
    throw new ApiError(
      "NETWORK_ERROR",
      `Could not reach the quiz server at ${SERVER_URL}. Check the server URL and that the backend is running.`
    );
  } finally {
    window.clearTimeout(timer);
  }
}
async function checkHealth() {
  try {
    const response = await fetch(`${SERVER_URL}/health`, {
      signal: AbortSignal.timeout(4e3)
    });
    if (!response.ok) return false;
    const body = await response.json();
    return body.status === "ok";
  } catch {
    return false;
  }
}
function isLeaderboardEntry(value) {
  if (!value || typeof value !== "object") return false;
  const entry = value;
  return Number.isInteger(entry.rank) && typeof entry.nickname === "string" && Number.isFinite(entry.score) && Number.isInteger(entry.correctAnswers);
}
function isResultsResponse(value) {
  if (!value || typeof value !== "object") return false;
  const results = value;
  return typeof results.roomCode === "string" && /^[A-Z0-9]{6}$/.test(results.roomCode) && typeof results.reason === "string" && typeof results.endedAt === "string" && Array.isArray(results.leaderboard) && results.leaderboard.every(isLeaderboardEntry);
}
async function fetchResults(roomCode) {
  try {
    const response = await fetch(
      `${SERVER_URL}/api/rooms/${encodeURIComponent(roomCode)}/results`,
      { signal: AbortSignal.timeout(8e3) }
    );
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const error = body?.error;
      throw new ApiError(
        error?.code ?? "REQUEST_FAILED",
        error?.message ?? `The server returned HTTP ${response.status}.`,
        response.status
      );
    }
    if (!isResultsResponse(body)) {
      throw new ApiError(
        "INVALID_RESPONSE",
        "The server returned unexpected results. Check the backend version.",
        response.status
      );
    }
    return body;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("TIMEOUT", "Loading the results took too long. Try again.");
    }
    throw new ApiError(
      "NETWORK_ERROR",
      `Could not reach the results server at ${SERVER_URL}.`
    );
  }
}
export {
  ApiError,
  checkHealth,
  createRoom,
  fetchResults
};
