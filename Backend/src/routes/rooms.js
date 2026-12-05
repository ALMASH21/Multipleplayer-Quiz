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

export function createRoomRouter(roomManager) {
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

  return router;
}
