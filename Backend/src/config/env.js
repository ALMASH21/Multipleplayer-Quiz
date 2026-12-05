import 'dotenv/config';

const required = ['MONGODB_URI', 'OPENAI_API_KEY'];
const missing = required.filter((name) => !process.env[name]);

if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
}

const port = Number(process.env.PORT ?? 4000);
const reconnectGraceMs = Number(process.env.ROOM_RECONNECT_GRACE_MS ?? 30000);
const basePoints = Number(process.env.ANSWER_BASE_POINTS ?? 1000);
const speedBonus = Number(process.env.ANSWER_SPEED_BONUS ?? 500);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}

if (!Number.isInteger(reconnectGraceMs) || reconnectGraceMs < 1000) {
  throw new Error('ROOM_RECONNECT_GRACE_MS must be an integer of at least 1000');
}

if (!Number.isInteger(basePoints) || basePoints < 0 || !Number.isInteger(speedBonus) || speedBonus < 0) {
  throw new Error('Scoring point values must be non-negative integers');
}

export const config = Object.freeze({
  port,
  mongoUri: process.env.MONGODB_URI,
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  openAiApiKey: process.env.OPENAI_API_KEY,
  openAiModel: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
  openAiBaseUrl: (process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/+$/, ''),
  reconnectGraceMs,
  basePoints,
  speedBonus,
});
