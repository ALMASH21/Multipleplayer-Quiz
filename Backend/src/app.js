import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { errorHandler } from './middleware/errorHandler.js';
import { createRoomRouter } from './routes/rooms.js';

export function createApp({ roomManager, corsOrigins, findCompletedGame, trustProxy = false }) {
  const app = express();

  app.disable('x-powered-by');
  if (trustProxy) app.set('trust proxy', trustProxy);
  app.use(helmet());
  app.use(cors({
    origin: (origin, callback) => callback(null, !origin || corsOrigins.includes(origin)),
  }));
  app.use(express.json({ limit: '16kb' }));

  app.get('/health', (_request, response) => {
    response.json({
      status: 'ok',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    });
  });
  app.use('/api/rooms', createRoomRouter(roomManager, { findCompletedGame }));
  app.use((_request, response) => {
    response.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Endpoint not found' },
    });
  });
  app.use(errorHandler);

  return app;
}
