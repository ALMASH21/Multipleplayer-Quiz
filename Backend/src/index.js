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
  maxPlayers: config.maxPlayers,
  lobbyRoomTtlMs: config.lobbyRoomTtlMs,
});

const app = createApp({
  roomManager,
  corsOrigins: config.corsOrigins,
  trustProxy: config.trustProxy,
  findCompletedGame: (roomCode) => CompletedGame.findOne({ roomCode }).lean(),
});
httpServer.on('request', app);
registerSocketHandlers(io, roomManager, { trustProxy: config.trustProxy });

httpServer.listen(config.port, () => {
  console.info(`Quiz backend listening on port ${config.port}`);
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.info(`${signal} received; shutting down`);

  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 5000);
    timer.unref?.();
    io.close(() => {
      clearTimeout(timer);
      resolve();
    });
  });
  await roomManager.shutdown();
  await mongoose.disconnect();
  process.exit(0);
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
});
