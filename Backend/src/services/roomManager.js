import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { calculateScore } from './scoring.js';

const CODE_CHARACTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const NEXT_QUESTION_DELAY_MS = 3000;
const FINISHED_ROOM_TTL_MS = 60 * 60 * 1000;

const tokenHash = (token) => createHash('sha256').update(token).digest();

function tokenMatches(storedHash, token) {
  if (!storedHash || typeof token !== 'string') return false;
  return timingSafeEqual(storedHash, tokenHash(token));
}

function createRoomCode() {
  return Array.from({ length: 6 }, () => CODE_CHARACTERS[randomInt(CODE_CHARACTERS.length)]).join('');
}

export class RoomError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'RoomError';
    this.code = code;
  }
}

export class RoomManager {
  constructor({ io, generateQuestions, persistFinishedGame, reconnectGraceMs, basePoints, speedBonus }) {
    this.io = io;
    this.generateQuestions = generateQuestions;
    this.persistFinishedGame = persistFinishedGame;
    this.reconnectGraceMs = reconnectGraceMs;
    this.basePoints = basePoints;
    this.speedBonus = speedBonus;
    this.rooms = new Map();
    this.socketRoomCodes = new Map();
  }

  async createRoom({ topic, questionCount, timePerQuestion }) {
    const { questions } = await this.generateQuestions({ topic, questionCount });
    let roomCode;
    do {
      roomCode = createRoomCode();
    } while (this.rooms.has(roomCode));

    const hostToken = randomBytes(32).toString('base64url');
    const room = {
      roomCode,
      topic,
      questions,
      timePerQuestion,
      hostTokenHash: tokenHash(hostToken),
      hostSocketId: null,
      hostDisconnectTimer: null,
      players: new Map(),
      phase: 'lobby',
      pausedPhase: null,
      currentQuestionIndex: -1,
      currentQuestionStartedAt: null,
      questionTimer: null,
      transitionTimer: null,
      questionEndsAt: null,
      pausedRemainingMs: 0,
      startedAt: null,
      endedAt: null,
      savePromise: null,
      cleanupTimer: null,
    };

    this.rooms.set(roomCode, room);
    return {
      roomCode,
      hostToken,
      topic,
      questionCount: questions.length,
      questions,
    };
  }

  joinPlayer({ roomCode, nickname, socketId }) {
    const room = this.getRoom(roomCode);
    if (room.phase !== 'lobby') {
      throw new RoomError('ROOM_ALREADY_STARTED', 'This room has already started');
    }
    if ([...room.players.values()].some((player) => player.socketId === socketId)) {
      throw new RoomError('ALREADY_JOINED', 'This connection has already joined the room');
    }

    const normalizedNickname = nickname.toLocaleLowerCase();
    if ([...room.players.values()].some((player) => player.nickname.toLocaleLowerCase() === normalizedNickname)) {
      throw new RoomError('NICKNAME_TAKEN', 'That nickname is already in use in this room');
    }

    const playerToken = randomBytes(32).toString('base64url');
    const player = {
      id: randomBytes(16).toString('hex'),
      nickname,
      tokenHash: tokenHash(playerToken),
      score: 0,
      correctAnswers: 0,
      joinedAt: new Date(),
      socketId,
      disconnectedAt: null,
      removalTimer: null,
      answers: new Map(),
      expired: false,
    };

    room.players.set(player.id, player);
    this.trackSocket(socketId, roomCode);
    this.io.sockets.sockets.get(socketId)?.join(roomCode);
    this.emitLobby(room);
    return {
      playerId: player.id,
      playerToken,
      nickname: player.nickname,
      phase: room.phase,
      leaderboard: this.getLeaderboard(room),
    };
  }

  rejoinPlayer({ roomCode, playerToken, socketId }) {
    const room = this.getRoom(roomCode);
    if (room.phase === 'finished') {
      throw new RoomError('ROOM_FINISHED', 'This game has already finished');
    }

    const player = [...room.players.values()].find((candidate) => tokenMatches(candidate.tokenHash, playerToken));
    if (!player || !player.disconnectedAt || Date.now() - player.disconnectedAt.getTime() > this.reconnectGraceMs) {
      throw new RoomError('RECONNECT_EXPIRED', 'Player could not be reconnected within the reconnect grace period');
    }

    clearTimeout(player.removalTimer);
    player.removalTimer = null;
    player.disconnectedAt = null;
    player.socketId = socketId;
    player.expired = false;
    this.trackSocket(socketId, roomCode);
    this.io.sockets.sockets.get(socketId)?.join(roomCode);

    if (room.phase === 'lobby') this.emitLobby(room);
    else if (room.phase !== 'paused') this.emitLeaderboard(room);
    if (room.phase === 'question') this.emitAnswerCount(room);
    return {
      playerId: player.id,
      nickname: player.nickname,
      phase: room.phase,
      leaderboard: this.getLeaderboard(room),
      question: room.phase === 'question'
        ? { ...this.getPublicQuestion(room), endsAt: new Date(room.questionEndsAt).toISOString() }
        : null,
      reveal: room.phase === 'reveal'
        ? {
          questionIndex: room.currentQuestionIndex,
          correctIndex: room.questions[room.currentQuestionIndex].correctIndex,
        }
        : null,
    };
  }

  joinHost({ roomCode, hostToken, socketId }) {
    const room = this.getRoom(roomCode);
    if (!tokenMatches(room.hostTokenHash, hostToken)) {
      throw new RoomError('INVALID_HOST_TOKEN', 'Host credentials are invalid');
    }

    clearTimeout(room.hostDisconnectTimer);
    room.hostDisconnectTimer = null;
    room.hostSocketId = socketId;
    this.trackSocket(socketId, roomCode);
    this.io.sockets.sockets.get(socketId)?.join(roomCode);

    return {
      roomCode,
      phase: room.phase,
      topic: room.topic,
      playerCount: room.players.size,
      leaderboard: this.getLeaderboard(room),
    };
  }

  updateQuestions({ roomCode, socketId, questions }) {
    const room = this.getRoom(roomCode);
    this.assertHost(room, socketId);
    if (room.phase !== 'lobby') {
      throw new RoomError('INVALID_GAME_STATE', 'Questions can only be edited before the game starts');
    }

    room.questions = questions.map((question) => ({
      text: question.text,
      options: [...question.options],
      correctIndex: question.correctIndex,
    }));
    return { questionCount: room.questions.length };
  }

  startGame({ roomCode, socketId }) {
    const room = this.getRoom(roomCode);
    this.assertHost(room, socketId);
    if (room.phase !== 'lobby') {
      throw new RoomError('INVALID_GAME_STATE', 'The game can only start from the lobby');
    }
    if (room.players.size === 0) {
      throw new RoomError('NO_PLAYERS', 'At least one player must join before the game starts');
    }

    room.startedAt = new Date();
    this.sendNextQuestion(room);
  }

  submitAnswer({ roomCode, socketId, answerIndex }) {
    const room = this.getRoom(roomCode);
    const player = [...room.players.values()].find((candidate) => candidate.socketId === socketId);
    if (!player) {
      throw new RoomError('PLAYER_NOT_JOINED', 'Join the room before submitting an answer');
    }
    if (room.phase !== 'question') {
      throw new RoomError('QUESTION_CLOSED', 'There is no active question');
    }
    if (Date.now() >= room.questionEndsAt) {
      throw new RoomError('ANSWER_TOO_LATE', 'The answer deadline has passed');
    }
    if (player.answers.has(room.currentQuestionIndex)) {
      throw new RoomError('ANSWER_ALREADY_SUBMITTED', 'Only one answer is allowed per question');
    }

    player.answers.set(room.currentQuestionIndex, {
      answerIndex,
      answeredAt: Date.now(),
    });
    this.emitAnswerCount(room);

    const activePlayers = [...room.players.values()].filter((candidate) => candidate.socketId);
    if (activePlayers.length > 0 && activePlayers.every((candidate) => candidate.answers.has(room.currentQuestionIndex))) {
      this.revealAnswer(room);
    }
  }

  resumeGame({ roomCode, socketId }) {
    const room = this.getRoom(roomCode);
    this.assertHost(room, socketId);
    if (room.phase !== 'paused') {
      throw new RoomError('INVALID_GAME_STATE', 'The game is not paused');
    }

    room.phase = room.pausedPhase;
    room.pausedPhase = null;

    if (room.phase === 'question') {
      const elapsedMs = room.timePerQuestion * 1000 - room.pausedRemainingMs;
      room.currentQuestionStartedAt = Date.now() - elapsedMs;
      room.questionEndsAt = Date.now() + room.pausedRemainingMs;
      this.io.to(room.roomCode).emit('game:question', {
        ...this.getPublicQuestion(room),
        endsAt: new Date(room.questionEndsAt).toISOString(),
      });
      room.questionTimer = setTimeout(() => this.revealAnswer(room), room.pausedRemainingMs);
    } else if (room.phase === 'reveal') {
      room.transitionTimer = setTimeout(() => this.sendNextQuestion(room), room.pausedRemainingMs);
    } else {
      this.emitLobby(room);
    }
    room.pausedRemainingMs = 0;
  }

  handleDisconnect(socketId) {
    const roomCodes = this.socketRoomCodes.get(socketId) ?? [];
    this.socketRoomCodes.delete(socketId);
    for (const roomCode of roomCodes) {
      const room = this.rooms.get(roomCode);
      if (!room) continue;

      if (room.hostSocketId === socketId) {
        room.hostSocketId = null;
        if (room.phase !== 'finished') {
          this.pauseForHostDisconnect(room);
          room.hostDisconnectTimer = setTimeout(() => {
            if (!room.hostSocketId && room.phase !== 'finished') {
              void this.finishGame(room, 'host_disconnected');
            }
          }, this.reconnectGraceMs);
        }
      }

      for (const player of room.players.values()) {
        if (player.socketId !== socketId) continue;

        player.socketId = null;
        player.disconnectedAt = new Date();
        if (room.phase === 'question') this.emitAnswerCount(room);
        player.removalTimer = setTimeout(() => {
          if (player.socketId || !room.players.has(player.id)) return;
          if (room.phase === 'lobby') {
            room.players.delete(player.id);
            this.emitLobby(room);
          } else if (room.phase !== 'finished') {
            player.expired = true;
            this.emitLeaderboard(room);
          }
        }, this.reconnectGraceMs);
      }
    }
  }

  pauseForHostDisconnect(room) {
    if (room.phase === 'finished' || room.phase === 'paused') return;

    room.pausedPhase = room.phase;
    if (room.phase === 'question') {
      clearTimeout(room.questionTimer);
      room.pausedRemainingMs = Math.max(0, room.questionEndsAt - Date.now());
    } else if (room.phase === 'reveal') {
      clearTimeout(room.transitionTimer);
      room.pausedRemainingMs = NEXT_QUESTION_DELAY_MS;
    }
    room.phase = 'paused';
    this.io.to(room.roomCode).emit('game:paused', {
      reason: 'host_disconnected',
      reconnectWithinMs: this.reconnectGraceMs,
    });
  }

  sendNextQuestion(room) {
    if (room.phase === 'paused' || room.phase === 'finished') return;

    room.currentQuestionIndex += 1;
    if (room.currentQuestionIndex >= room.questions.length) {
      void this.finishGame(room, 'completed');
      return;
    }

    room.phase = 'question';
    room.currentQuestionStartedAt = Date.now();
    room.questionEndsAt = room.currentQuestionStartedAt + room.timePerQuestion * 1000;
    const publicQuestion = {
      ...this.getPublicQuestion(room),
      endsAt: new Date(room.questionEndsAt).toISOString(),
    };
    this.io.to(room.roomCode).emit('game:question', publicQuestion);
    this.emitAnswerCount(room);
    room.questionTimer = setTimeout(() => this.revealAnswer(room), room.timePerQuestion * 1000);
  }

  revealAnswer(room) {
    if (room.phase !== 'question') return;
    clearTimeout(room.questionTimer);
    room.phase = 'reveal';
    const question = room.questions[room.currentQuestionIndex];

    for (const player of room.players.values()) {
      const answer = player.answers.get(room.currentQuestionIndex);
      if (!answer || answer.answerIndex !== question.correctIndex) continue;

      const awarded = calculateScore({
        elapsedMs: answer.answeredAt - room.currentQuestionStartedAt,
        timeLimitMs: room.timePerQuestion * 1000,
        basePoints: this.basePoints,
        speedBonus: this.speedBonus,
      });
      player.score += awarded.total;
      player.correctAnswers += 1;
    }

    this.emitAnswerCount(room);
    this.io.to(room.roomCode).emit('game:reveal', {
      questionIndex: room.currentQuestionIndex,
      correctIndex: question.correctIndex,
    });
    this.emitLeaderboard(room);
    room.transitionTimer = setTimeout(() => this.sendNextQuestion(room), NEXT_QUESTION_DELAY_MS);
  }

  async finishGame(room, reason) {
    if (room.phase === 'finished') return;
    clearTimeout(room.questionTimer);
    clearTimeout(room.transitionTimer);
    clearTimeout(room.hostDisconnectTimer);
    room.phase = 'finished';
    room.endedAt = new Date();

    const results = {
      roomCode: room.roomCode,
      reason,
      leaderboard: this.getLeaderboard(room),
      endedAt: room.endedAt.toISOString(),
    };
    this.io.to(room.roomCode).emit('game:finished', results);

    if (room.startedAt && !room.savePromise) {
      room.savePromise = this.persistFinishedGame({
        roomCode: room.roomCode,
        topic: room.topic,
        questions: room.questions,
        players: [...room.players.values()].map(({ nickname, score, correctAnswers, joinedAt }) => ({
          nickname,
          score,
          correctAnswers,
          joinedAt,
        })),
        startedAt: room.startedAt,
        endedAt: room.endedAt,
      }).catch((error) => {
        this.io.to(room.roomCode).emit('game:error', {
          code: 'PERSISTENCE_FAILED',
          message: 'The game ended, but saving its results failed. Please contact the administrator.',
        });
        console.error(`Failed to persist completed room ${room.roomCode}:`, error);
      });
    }

    room.cleanupTimer = setTimeout(() => this.rooms.delete(room.roomCode), FINISHED_ROOM_TTL_MS);
  }

  getPublicQuestion(room) {
    const question = room.questions[room.currentQuestionIndex];
    if (!question) return null;
    return {
      questionIndex: room.currentQuestionIndex,
      questionCount: room.questions.length,
      text: question.text,
      options: question.options,
      timePerQuestion: room.timePerQuestion,
    };
  }

  getLeaderboard(room) {
    return [...room.players.values()]
      .sort((left, right) => right.score - left.score || left.nickname.localeCompare(right.nickname))
      .filter((player) => !player.expired)
      .map((player, index) => ({
        rank: index + 1,
        nickname: player.nickname,
        score: player.score,
        correctAnswers: player.correctAnswers,
      }));
  }

  emitLeaderboard(room) {
    this.io.to(room.roomCode).emit('game:leaderboard', {
      questionIndex: room.currentQuestionIndex,
      leaderboard: this.getLeaderboard(room),
    });
  }

  emitAnswerCount(room) {
    const players = [...room.players.values()].filter((player) => !player.expired);
    this.io.to(room.roomCode).emit('game:answerCount', {
      questionIndex: room.currentQuestionIndex,
      answeredCount: players.filter((player) => player.answers.has(room.currentQuestionIndex)).length,
      playerCount: players.length,
    });
  }

  emitLobby(room) {
    this.io.to(room.roomCode).emit('room:lobby', {
      roomCode: room.roomCode,
      topic: room.topic,
      phase: room.phase,
      players: [...room.players.values()].map(({ nickname }) => ({ nickname })),
    });
  }

  assertHost(room, socketId) {
    if (room.hostSocketId !== socketId) {
      throw new RoomError('HOST_ONLY', 'Only the connected host can perform this action');
    }
  }

  trackSocket(socketId, roomCode) {
    const roomCodes = this.socketRoomCodes.get(socketId) ?? new Set();
    roomCodes.add(roomCode);
    this.socketRoomCodes.set(socketId, roomCodes);
  }

  getRoom(roomCode) {
    const room = this.rooms.get(roomCode);
    if (!room) throw new RoomError('ROOM_NOT_FOUND', 'Room not found');
    return room;
  }
}
