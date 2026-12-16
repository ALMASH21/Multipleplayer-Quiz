import { io as createSocket } from 'socket.io-client';

const baseUrl = process.env.BASE_URL ?? 'http://localhost:4000';
const playerCount = Number(process.env.PLAYERS ?? 100);
const questionCount = Number(process.env.QUESTION_COUNT ?? 3);
const topic = process.env.TOPIC ?? 'general knowledge';

if (!Number.isInteger(playerCount) || playerCount < 100) {
  throw new Error('PLAYERS must be an integer of at least 100');
}

const createResponse = await fetch(`${baseUrl}/api/rooms`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ topic, questionCount, timePerQuestion: 15 }),
});
if (!createResponse.ok) {
  throw new Error(`Room creation failed (${createResponse.status}): ${await createResponse.text()}`);
}

const { roomCode, hostToken } = await createResponse.json();
const host = createSocket(baseUrl);
const players = Array.from({ length: playerCount }, (_, index) => createSocket(baseUrl));
const clients = [host, ...players];

function emitWithAck(socket, event, payload) {
  return new Promise((resolve, reject) => {
    socket.timeout(10000).emit(event, payload, (error, response) => {
      if (error) return reject(new Error(`${event} acknowledgement timed out`));
      if (!response?.ok) return reject(new Error(response?.error?.message ?? `${event} failed`));
      return resolve(response.data);
    });
  });
}

try {
  await Promise.all(clients.map((socket) => new Promise((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
  })));

  await emitWithAck(host, 'host:join', { roomCode, hostToken });
  await Promise.all(players.map((socket, index) => emitWithAck(socket, 'player:join', {
    roomCode,
    nickname: `LoadPlayer${index + 1}`,
  })));

  let answeredQuestions = 0;
  let answerFailures = 0;
  const answeredQuestion = new WeakMap();
  for (const socket of players) {
    socket.on('game:question', ({ questionIndex }) => {
      if (answeredQuestion.get(socket) === questionIndex) return;
      answeredQuestion.set(socket, questionIndex);
      socket.emit('player:answer', { roomCode, answerIndex: 0 });
    });
    socket.on('game:error', () => {
      answerFailures += 1;
    });
  }
  host.on('game:question', () => {
    answeredQuestions += 1;
  });

  const finished = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Load test timed out waiting for game:finished')), (questionCount * 20000) + 30000);
    host.once('game:finished', (result) => {
      clearTimeout(timeout);
      resolve(result);
    });
  });

  await emitWithAck(host, 'host:start', { roomCode });
  const result = await finished;

  if (result.reason !== 'completed') {
    throw new Error(`Expected the game to finish normally, got reason "${result.reason}"`);
  }
  if (result.leaderboard.length !== playerCount) {
    throw new Error(`Expected ${playerCount} leaderboard entries, got ${result.leaderboard.length}`);
  }
  if (answeredQuestions !== questionCount) {
    throw new Error(`Expected ${questionCount} questions, got ${answeredQuestions}`);
  }
  if (answerFailures > 0) {
    throw new Error(`${answerFailures} answer submissions were rejected`);
  }

  console.info(JSON.stringify({
    roomCode,
    players: playerCount,
    questions: answeredQuestions,
    results: result.leaderboard.length,
    reason: result.reason,
    answerFailures,
    topScore: result.leaderboard[0]?.score ?? 0,
  }, null, 2));
} finally {
  for (const socket of clients) socket.disconnect();
}
