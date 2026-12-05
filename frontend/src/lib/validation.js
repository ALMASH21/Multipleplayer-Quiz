const ROOM_CODE_PATTERN = /^[A-Z0-9]{6}$/;
function normalizeRoomCode(value) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}
function validateRoomCode(value) {
  const code = normalizeRoomCode(value);
  if (!code) return "Enter the 6-character room code.";
  if (code.length !== 6) return "Room codes are exactly 6 characters.";
  if (!ROOM_CODE_PATTERN.test(code)) return "Use letters and numbers only.";
  return null;
}
function validateNickname(value) {
  const nickname = value.trim();
  if (!nickname) return "Pick a nickname so players know who you are.";
  if (nickname.length > 24) return "Keep your nickname to 24 characters or fewer.";
  return null;
}
function validateTopic(value) {
  const topic = value.trim();
  if (topic.length < 2) return "Give the AI a topic with at least 2 characters.";
  if (topic.length > 120) return "Keep the topic to 120 characters or fewer.";
  return null;
}
function validateQuestionCount(value) {
  if (!Number.isInteger(value) || value < 1 || value > 50) {
    return "Choose between 1 and 50 questions.";
  }
  return null;
}
function validateTimePerQuestion(value) {
  if (!Number.isInteger(value) || value < 5 || value > 120) {
    return "Choose between 5 and 120 seconds per question.";
  }
  return null;
}
function validateQuestion(question) {
  if (!question.text.trim()) return "Every question needs text.";
  if (question.text.trim().length > 1e3) return "Question text must be 1000 characters or fewer.";
  if (question.options.length !== 4) return "Every question needs exactly four options.";
  if (question.options.some((option) => !option.trim())) return "All four options need text.";
  if (question.options.some((option) => option.trim().length > 500)) {
    return "Options must be 500 characters or fewer.";
  }
  if (!Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex > 3) {
    return "Mark one correct option.";
  }
  return null;
}
function clampInt(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}
export {
  ROOM_CODE_PATTERN,
  clampInt,
  normalizeRoomCode,
  validateNickname,
  validateQuestion,
  validateQuestionCount,
  validateRoomCode,
  validateTimePerQuestion,
  validateTopic
};
