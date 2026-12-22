const SESSION_KEY = "quizpop.session.v1";
const RESULTS_PREFIX = "quizpop.results.v1.";
const ANSWER_PREFIX = "quizpop.answer.v1.";
function readJson(key) {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function writeJson(key, value) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
  }
}
function remove(key) {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
  }
}
function isQuestion(value) {
  if (!value || typeof value !== "object") return false;
  const question = value;
  return typeof question.text === "string" && Array.isArray(question.options) && question.options.length === 4 && question.options.every((option) => typeof option === "string") && Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex <= 3;
}
function loadSession() {
  const session = readJson(SESSION_KEY);
  if (!session || typeof session !== "object") return null;
  if (session.role === "host") {
    const valid = typeof session.roomCode === "string" && /^[A-Z0-9]{6}$/.test(session.roomCode) && typeof session.hostToken === "string" && session.hostToken.length >= 32 && typeof session.topic === "string" && Number.isFinite(session.timePerQuestion) && Array.isArray(session.questions) && session.questions.length > 0 && session.questions.every(isQuestion);
    if (valid) return session;
  }
  if (session.role === "player") {
    const valid = typeof session.roomCode === "string" && /^[A-Z0-9]{6}$/.test(session.roomCode) && typeof session.playerId === "string" && typeof session.playerToken === "string" && session.playerToken.length >= 32 && typeof session.nickname === "string" && session.nickname.length > 0;
    if (valid) return session;
  }
  remove(SESSION_KEY);
  return null;
}
function saveSession(session) {
  writeJson(SESSION_KEY, session);
}
function clearSession() {
  remove(SESSION_KEY);
}
function sessionRole() {
  return loadSession()?.role ?? null;
}
function saveResults(roomCode, results) {
  writeJson(`${RESULTS_PREFIX}${roomCode}`, results);
}
function loadResults(roomCode) {
  const results = readJson(`${RESULTS_PREFIX}${roomCode}`);
  if (!results || typeof results !== "object" || !Array.isArray(results.leaderboard) || typeof results.reason !== "string") {
    return null;
  }
  return results;
}
function saveAnswer(roomCode, questionIndex, answerIndex) {
  writeJson(`${ANSWER_PREFIX}${roomCode}`, { questionIndex, answerIndex });
}
function loadAnswer(roomCode, questionIndex) {
  const saved = readJson(`${ANSWER_PREFIX}${roomCode}`);
  if (!saved || saved.questionIndex !== questionIndex || !Number.isInteger(saved.answerIndex)) return null;
  return saved.answerIndex;
}
function clearAnswer(roomCode) {
  remove(`${ANSWER_PREFIX}${roomCode}`);
}
function saveLeaderboardSnapshot(roomCode, leaderboard) {
  writeJson(`${RESULTS_PREFIX}snapshot.${roomCode}`, leaderboard);
}
function loadLeaderboardSnapshot(roomCode) {
  const snapshot = readJson(`${RESULTS_PREFIX}snapshot.${roomCode}`);
  return Array.isArray(snapshot) ? snapshot : null;
}
export {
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
  sessionRole
};
