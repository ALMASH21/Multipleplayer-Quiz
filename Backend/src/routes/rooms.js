import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createRoomSchema } from '../validators/room.js';

const createRoomLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many rooms created from this address. Please try again later.',
    },
  },
});

const resultsLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many result lookups. Please wait a moment and try again.',
    },
  },
});

function toResults(game) {
  const players = [...(game.players ?? [])]
    .sort((left, right) => right.score - left.score || left.nickname.localeCompare(right.nickname))
    .map((player, index) => ({
      rank: index + 1,
      nickname: player.nickname,
      score: player.score,
      correctAnswers: player.correctAnswers,
    }));

  return {
    roomCode: game.roomCode,
    topic: game.topic,
    reason: game.reason ?? 'completed',
    leaderboard: players,
    endedAt: game.endedAt instanceof Date ? game.endedAt.toISOString() : game.endedAt,
  };
}

export function createRoomRouter(roomManager, { findCompletedGame = async () => null } = {}) {
  const router = Router();

  router.post('/', createRoomLimiter, async (request, response) => {
    const parsed = createRoomSchema.safeParse(request.body);
    if (!parsed.success) {
      return response.status(400).json({
        error: {
          code: 'INVALID_PAYLOAD',
          message: parsed.error.issues[0]?.message ?? 'Invalid room configuration',
        },
      });
    }

    try {
      const room = await roomManager.createRoom(parsed.data);
      return response.status(201).json(room);
    } catch (error) {
      console.error('Room creation failed:', error);
      return response.status(502).json({
        error: {
          code: 'QUESTION_GENERATION_FAILED',
          message: 'Quiz questions could not be generated. Check the LLM configuration and try again.',
        },
      });
    }
  });

  router.get('/:roomCode/results', resultsLimiter, async (request, response, next) => {
    const roomCode = String(request.params.roomCode ?? '').toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(roomCode)) {
      return response.status(400).json({
        error: { code: 'INVALID_PAYLOAD', message: 'Room code must be six letters or digits' },
      });
    }

    try {
      const game = await findCompletedGame(roomCode);
      if (!game) {
        return response.status(404).json({
          error: { code: 'RESULTS_NOT_FOUND', message: 'No finished game was found for that room code' },
        });
      }
      return response.json(toResults(game));
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
