import { createServer } from 'node:http';
import { Server } from 'socket.io';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { config } from './config/env.js';
import { CompletedGame } from './models/CompletedGame.js';
import { createAiQuestionService } from './services/aiQuestions.js';
import { RoomManager } from './services/roomManager.js';
import { registerSocketHandlers } from './sockets/handlers.js';

await mongoose.connect(config.mongoUri);
console.info('Connected to MongoDB');

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: {
    origin: config.corsOrigins,
    methods: ['GET', 'POST'],
  },
  maxHttpBufferSize: 16 * 1024,
});

const aiQuestions = createAiQuestionService({
  apiKey: config.openAiApiKey,
  model: config.openAiModel,
  baseUrl: config.openAiBaseUrl,
});

const roomManager = new RoomManager({
  io,
  generateQuestions: (input) => aiQuestions.generate(input),
  persistFinishedGame: (game) => CompletedGame.create(game),
  reconnectGraceMs: config.reconnectGraceMs,
  basePoints: config.basePoints,
  speedBonus: config.speedBonus,
});

const app = createApp({ roomManager, corsOrigins: config.corsOrigins });
httpServer.on('request', app);
registerSocketHandlers(io, roomManager);

httpServer.listen(config.port, () => {
  console.info(`Quiz backend listening on port ${config.port}`);
});

async function shutdown(signal) {
  console.info(`${signal} received; shutting down`);
  io.close();
  await mongoose.disconnect();
  process.exit(0);
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
