import {
  answerSchema,
  joinHostSchema,
  joinPlayerSchema,
  kickPlayerSchema,
  leavePlayerSchema,
  rejoinPlayerSchema,
  roomCodeSchema,
  updateQuestionsSchema,
} from '../validators/room.js';
import { RoomError } from '../services/roomManager.js';
import { createSocketRateLimiter } from './rateLimiter.js';

function emitError(socket, error, ack) {
  const payload = {
    code: error instanceof RoomError ? error.code : 'INTERNAL_ERROR',
    message: error instanceof RoomError ? error.message : 'The request could not be completed',
  };
  socket.emit('game:error', payload);
  if (typeof ack === 'function') ack({ ok: false, error: payload });
  if (!(error instanceof RoomError)) console.error('Socket event failed:', error);
}

function validate(schema, payload) {
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new RoomError('INVALID_PAYLOAD', result.error.issues[0]?.message ?? 'Invalid event payload');
  }
  return result.data;
}

function clientIp(socket) {
  const forwarded = socket.handshake?.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return socket.handshake?.address ?? 'unknown';
}

export function registerSocketHandlers(io, roomManager, { trustProxy = false } = {}) {
  const limiter = createSocketRateLimiter({ limit: 5, windowMs: 10000 });
  const joinLimiter = createSocketRateLimiter({ limit: 30, windowMs: 60000 });

  io.on('connection', (socket) => {
    const ip = trustProxy ? clientIp(socket) : (socket.handshake?.address ?? 'unknown');
    const bind = (eventName, schema, action, { rateLimit = false } = {}) => {
      socket.on(eventName, async (payload, ack) => {
        try {
          if (rateLimit && !limiter.allow(socket.id, eventName)) {
            throw new RoomError('RATE_LIMITED', 'Too many requests. Please wait a moment and try again.');
          }
          const data = validate(schema, payload);
          const result = await action(data);
          if (typeof ack === 'function') ack({ ok: true, data: result ?? null });
        } catch (error) {
          emitError(socket, error, ack);
        }
      });
    };

    bind('host:join', joinHostSchema, (data) => {
      const state = roomManager.joinHost({ ...data, socketId: socket.id });
      socket.emit('host:state', state);
      return state;
    }, { rateLimit: true });

    bind('host:updateQuestions', updateQuestionsSchema, (data) => (
      roomManager.updateQuestions({ ...data, socketId: socket.id })
    ), { rateLimit: true });

    bind('host:start', roomCodeSchema, (data) => {
      roomManager.startGame({ ...data, socketId: socket.id });
    }, { rateLimit: true });

    bind('host:resume', joinHostSchema, (data) => {
      roomManager.joinHost({ ...data, socketId: socket.id });
      roomManager.resumeGame({ roomCode: data.roomCode, socketId: socket.id });
    }, { rateLimit: true });

    bind('host:reveal', roomCodeSchema, (data) => (
      roomManager.hostReveal({ ...data, socketId: socket.id })
    ), { rateLimit: true });

    bind('host:end', roomCodeSchema, (data) => (
      roomManager.endGame({ ...data, socketId: socket.id })
    ), { rateLimit: true });

    bind('host:kick', kickPlayerSchema, (data) => (
      roomManager.kickPlayer({ ...data, socketId: socket.id })
    ), { rateLimit: true });

    bind('player:join', joinPlayerSchema, (data) => {
      if (!joinLimiter.allow(ip, 'player:join')) {
        throw new RoomError('RATE_LIMITED', 'Too many join attempts. Please wait a minute and try again.');
      }
      return roomManager.joinPlayer({ ...data, socketId: socket.id });
    }, { rateLimit: true });

    bind('player:rejoin', rejoinPlayerSchema, (data) => (
      roomManager.rejoinPlayer({ ...data, socketId: socket.id })
    ), { rateLimit: true });

    bind('player:answer', answerSchema, (data) => {
      roomManager.submitAnswer({ ...data, socketId: socket.id });
    }, { rateLimit: true });

    bind('player:leave', leavePlayerSchema, (data) => (
      roomManager.leavePlayer({ ...data, socketId: socket.id })
    ), { rateLimit: true });

    socket.on('disconnect', () => {
      limiter.clearSocket(socket.id);
      roomManager.handleDisconnect(socket.id);
    });
  });
}
