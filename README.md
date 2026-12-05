# Quizpop — real-time multiplayer quiz

Kahoot-style multiplayer quiz: a host types a topic, an LLM writes the questions, players join with a six-character room code from their phones, and everyone answers against a server-authoritative timer with speed scoring and live standings.

There is no hardcoded quiz content. Questions come from an OpenAI-compatible chat-completions API at runtime.

```
Multipleplayer-Quiz/
├─ Backend/        Node 20 + Express + Socket.IO + MongoDB + Zod
├─ frontend/       React 19 + Vite + Tailwind CSS v4 + React Router
├─ CONTRACT.md     Additive socket contract used by the frontend
└─ README.md       This file
```

## Requirements

- Node.js 20+ (22 recommended)
- MongoDB running locally or a MongoDB Atlas URI
- An OpenAI API key, or any OpenAI-compatible endpoint

## Quick start

### 1. MongoDB

Make sure MongoDB is listening on `mongodb://127.0.0.1:27017` (the default). The backend database name is part of `MONGODB_URI`.

### 2. Backend

```powershell
cd Backend
Copy-Item .env.example .env
# edit .env: set MONGODB_URI and OPENAI_API_KEY
npm install
npm run dev
```

Check `http://localhost:4000/health`. It must report `{"status":"ok","database":"connected"}`.

### 3. Frontend

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`. The frontend defaults to `http://localhost:4000` when `VITE_SERVER_URL` is not set.

The backend's `CORS_ORIGINS` must include the frontend origin (`http://localhost:5173`).

## Environment variables

### Backend (`Backend/.env`)

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `MONGODB_URI` | yes | — | MongoDB connection string, e.g. `mongodb://127.0.0.1:27017/quizpop` |
| `OPENAI_API_KEY` | yes | — | API key for the question generator |
| `OPENAI_MODEL` | no | `gpt-4o-mini` | Chat-completions model |
| `OPENAI_BASE_URL` | no | OpenAI | OpenAI-compatible base URL (local gateways, Azure, etc.) |
| `PORT` | no | `4000` | HTTP + Socket.IO port |
| `CORS_ORIGINS` | no | `http://localhost:5173` | Comma-separated allowed origins |
| `ROOM_RECONNECT_GRACE_MS` | no | `30000` | Host/player reconnect grace period |
| `ANSWER_BASE_POINTS` | no | `1000` | Points for a correct answer |
| `ANSWER_SPEED_BONUS` | no | `500` | Maximum extra points for answering instantly |

### Frontend (`frontend/.env`)

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `VITE_SERVER_URL` | no | `http://localhost:4000` | Backend base URL for HTTP and Socket.IO |

`VITE_SERVER_URL` is compiled into the bundle at build time, so set it before `npm run build` for a deployed frontend.

## Scripts

| Location | Command | What it does |
| --- | --- | --- |
| `Backend` | `npm start` | Start the server |
| `Backend` | `npm run dev` | Start with `node --watch` |
| `Backend` | `npm test` | Scoring + HTTP validation tests (`node:test`) |
| `Backend` | `npm run load-test` | 100 real Socket.IO players against a live backend |
| `frontend` | `npm run dev` | Vite dev server on 5173 |
| `frontend` | `npm run build` | Production build into `frontend/dist` |
| `frontend` | `npm run preview` | Serve the production build |
| `frontend` | `npm run lint` | Oxlint |
| `frontend` | `npm test` | Reducer, validation, storage, and format tests (`node:test`) |

## HTTP API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Server + MongoDB status |
| `POST` | `/api/rooms` | Create a room and generate questions |

`POST /api/rooms` takes:

```json
{ "topic": "space exploration", "questionCount": 10, "timePerQuestion": 20 }
```

It returns the six-character `roomCode`, a secret `hostToken`, and the generated questions. Treat `hostToken` as a password; it authorizes host actions and must only be sent to the host client. Players never receive correct answers before a reveal.

Limits: 10 room creations per IP per hour, and 5 guarded socket actions per socket per 10 seconds.

## Socket contract

Every client → server event acknowledges with:

```json
{ "ok": true, "data": {} }
```

or

```json
{ "ok": false, "error": { "code": "ERROR_CODE", "message": "Human readable" } }
```

Errors are also emitted to the requesting socket as `game:error`.

### Core events

| Event | Direction | Payload / result |
| --- | --- | --- |
| `host:join` | C → S | `{ roomCode, hostToken }`; authorizes the host, returns state via ack + `host:state` |
| `host:start` | C → S | `{ roomCode }`; starts a lobby with at least one player |
| `host:resume` | C → S | `{ roomCode, hostToken }`; re-authenticates and resumes a paused game |
| `player:join` | C → S | `{ roomCode, nickname }`; ack includes `playerId`, `playerToken`, phase, leaderboard |
| `player:rejoin` | C → S | `{ roomCode, playerToken }`; restores a disconnected player |
| `player:answer` | C → S | `{ roomCode, answerIndex }`; one answer per question |
| `host:state` | S → host | `{ roomCode, phase, topic, playerCount, leaderboard }` |
| `room:lobby` | S → room | `{ roomCode, topic, phase, players: [{ nickname }] }` |
| `game:question` | S → room | `{ questionIndex, questionCount, text, options, timePerQuestion, endsAt }`; no `correctIndex` |
| `game:reveal` | S → room | `{ questionIndex, correctIndex }` |
| `game:leaderboard` | S → room | `{ questionIndex, leaderboard: [{ rank, nickname, score, correctAnswers }] }` |
| `game:paused` | S → room | `{ reason, reconnectWithinMs }` when the host disconnects |
| `game:finished` | S → room | `{ roomCode, reason, leaderboard, endedAt }` |
| `game:error` | S → socket | `{ code, message }` |

### Frontend additions

Documented in [`CONTRACT.md`](./CONTRACT.md):

- `host:updateQuestions` — apply host preview edits before the game starts.
- `game:answerCount` — live `{ answeredCount, playerCount }` for the host.
- `player:rejoin` also returns `reveal` when the room is revealing.

## Game rules

- The host creates a room; players join the lobby with a unique nickname.
- All deadlines, answer timing, and scores are calculated on the server. Client timestamps and scores are never trusted.
- A correct answer earns the base score plus a linearly decreasing speed bonus. Incorrect or late answers score zero. Duplicate answers are rejected.
- A question reveals when every connected player has answered or the server timer expires.
- Players can reconnect with their `playerToken` inside the grace period. The host can resume with `host:resume`; timers pause while the host is away, and the game ends if the host does not return in time.
- Finished games are stored in MongoDB (`CompletedGame`).

## Screens

| Route | Role | Screen |
| --- | --- | --- |
| `/` | anyone | Landing page |
| `/host` | host | Topic, question count, time, AI generation, preview + edit |
| `/host/lobby` | host | Room code, live player list, start |
| `/host/game` | host | Live question, answer count, reveal |
| `/play` | player | Room code + nickname |
| `/play/lobby` | player | Waiting room |
| `/play/game` | player | Tap-to-answer, locked answer, reveal |
| `/results` | both | Podium, own result, full standings |
| `*` | anyone | 404 |

Phase changes are routed automatically, so a reconnecting host or player always lands on the screen for the server's current phase.

## Tests

```powershell
cd Backend;  npm test    # 4 tests: scoring boundaries, HTTP validation
cd frontend; npm test    # 36 tests: reducer, validation, storage, formatting
```

The frontend suite uses the built-in Node test runner and needs no extra dependencies. It covers the game state machine (questions, answers, reveal scoring, pause, finish, rejoin, reset), form validation, localStorage session/answer/results validation, and display helpers.

For a real end-to-end check, start MongoDB, the backend, and the frontend, then run the host flow in one browser and join from a phone-sized window in a second profile. The manual QA matrix (long nicknames, 100 players, rapid taps, slow network, reload mid-question, reconnect/leave) is documented in [`frontend/README.md`](./frontend/README.md).

## Production notes

- Room state and timers are held in process memory. Run a single backend instance, or add the Redis Socket.IO adapter and move room/timer state to Redis before scaling horizontally.
- Serve the built `frontend/dist` over HTTPS and put the backend behind HTTPS as well. Set `CORS_ORIGINS` to the real frontend origin.
- `hostToken` and `playerToken` are bearer secrets. Never log them or send them to other clients.
- Use MongoDB Atlas (or a managed Mongo) in production, and keep `.env` out of version control.
- The frontend ships as one JS chunk today; split routes with `React.lazy` if the bundle keeps growing.

## More documentation

- [`frontend/README.md`](./frontend/README.md) — architecture, state model, timer/reconnect design, accessibility, file-by-file map.
- [`CONTRACT.md`](./CONTRACT.md) — additive socket events and payloads.
- `Backend/src/` — `services/roomManager.js` (phases, timers, scoring, reconnection), `services/aiQuestions.js` (LLM schema + retries), `validators/room.js` (payload schemas).
