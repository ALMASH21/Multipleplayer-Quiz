# Multipleplayer-Quiz

**Live Demo:** [multipleplayer-quiz.vercel.app](https://multipleplayer-quiz.vercel.app/)

A real-time multiplayer quiz game where players join rooms, compete in timed quizzes, and track their scores on a live leaderboard.

## Quizpop — real-time multiplayer quiz

Kahoot-style multiplayer quiz: a host types a topic, an LLM writes the questions, players join with a six-character room code from their phones, and everyone answers against a server-authoritative timer with speed scoring and live standings.

There is no hardcoded quiz content. Questions come from an OpenAI-compatible chat-completions API at runtime.

```
Multipleplayer-Quiz/
├─ Backend/        Node 20 + Express + Socket.IO + MongoDB + Zod
├─ frontend/       React 19 + Vite + Tailwind CSS v4 + React Router
├─ .github/        GitHub Actions CI (tests, lint, build, Docker images)
├─ docker-compose.yml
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
New-Item .env -ItemType File
# edit .env: set MONGODB_URI and OPENAI_API_KEY
npm install
npm run dev
```

Check `http://localhost:4000/health`. It must report `{"status":"ok","database":"connected"}`.

### 3. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The frontend defaults to `http://localhost:4000` when `VITE_SERVER_URL` is not set.

The backend's `CORS_ORIGINS` must include the frontend origin (`http://localhost:5173`).

## Docker Compose

The full stack can run in Docker: MongoDB, the backend API/socket server, and the production frontend served by nginx.

```powershell
# from the repository root
$env:OPENAI_API_KEY = "sk-..."
docker compose up --build
```

Open `http://localhost:8080`. The backend is published on `http://localhost:4000`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | required | Passed to the backend container |
| `VITE_SERVER_URL` | `http://localhost:4000` | Backend URL compiled into the frontend build |
| `CORS_ORIGINS` | `http://localhost:8080` | Allowed frontend origin |
| `BACKEND_PORT` | `4000` | Host port for the backend |
| `FRONTEND_PORT` | `8080` | Host port for the frontend |
| `TRUST_PROXY` | `0` | Set to `1` only when a reverse proxy sits in front of the stack |

Because `VITE_SERVER_URL` is a build argument, rebuild the frontend image after changing the public backend URL. For a real deployment, put both services behind HTTPS (for example a reverse proxy or load balancer) and set `TRUST_PROXY` so rate limiting sees client IPs.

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
| `MAX_PLAYERS_PER_ROOM` | no | `200` | Hard cap on players in one room |
| `LOBBY_ROOM_TTL_MS` | no | `1800000` | Delete a lobby that never gets a host connection |
| `TRUST_PROXY` | no | off | Express `trust proxy` value; set to `1` behind one proxy |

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
| `Backend` | `npm test` | Scoring, HTTP and room-manager tests (`node:test`) |
| `Backend` | `npm run load-test` | 100 real Socket.IO players against a live backend |
| `frontend` | `npm run dev` | Vite dev server on 5173 |
| `frontend` | `npm run build` | Production build into `frontend/dist` |
| `frontend` | `npm run preview` | Serve the production build |
| `frontend` | `npm run lint` | Oxlint |
| `frontend` | `npm test` | Reducer, validation, storage, and format tests (`node:test`) |
| `frontend` | `npm run e2e` | Playwright browser E2E against the real backend + MongoDB, with a mock OpenAI-compatible server and a production preview build |
| `frontend` | `npm run e2e:ui` | Playwright UI mode |

## HTTP API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Server + MongoDB status |
| `POST` | `/api/rooms` | Create a room and generate questions |
| `GET` | `/api/rooms/:roomCode/results` | Final standings for a finished room (saved in MongoDB) |

`GET /api/rooms/:roomCode/results` returns:

```json
{
  "roomCode": "ABC123",
  "topic": "space exploration",
  "reason": "completed",
  "leaderboard": [
    { "rank": 1, "nickname": "Ada", "score": 2400, "correctAnswers": 8 }
  ],
  "endedAt": "2026-12-06T12:00:00.000Z"
}
```

`reason` is one of `completed`, `host_ended`, or `host_disconnected`. Unknown codes return `404 RESULTS_NOT_FOUND`.

`POST /api/rooms` takes:

```json
{ "topic": "space exploration", "questionCount": 10, "timePerQuestion": 20 }
```

It returns the six-character `roomCode`, a secret `hostToken`, and the generated questions. Treat `hostToken` as a password; it authorizes host actions and must only be sent to the host client. Players never receive correct answers before a reveal.

Limits: 10 room creations per IP per hour, 30 join attempts per IP per minute, 60 result lookups per IP per minute, and 5 guarded socket actions per socket per 10 seconds. Rooms are capped at `MAX_PLAYERS_PER_ROOM` players.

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
| `host:join` | C → S | `{ roomCode, hostToken }`; authorizes the host, returns a full `host:state` snapshot |
| `host:updateQuestions` | C → S | `{ roomCode, questions }`; replaces the generated set before the start |
| `host:start` | C → S | `{ roomCode }`; starts a lobby with at least one connected player |
| `host:resume` | C → S | `{ roomCode, hostToken }`; re-authenticates and resumes a paused game |
| `host:reveal` | C → S | `{ roomCode }`; ends the current question early and reveals the answer |
| `host:end` | C → S | `{ roomCode }`; ends the quiz and publishes final standings |
| `host:kick` | C → S | `{ roomCode, nickname }`; removes a player and emits `player:kicked` to them |
| `player:join` | C → S | `{ roomCode, nickname }`; ack includes `playerId`, `playerToken`, phase, leaderboard |
| `player:rejoin` | C → S | `{ roomCode, playerToken }`; restores a disconnected player, including the current question/reveal/pause |
| `player:answer` | C → S | `{ roomCode, answerIndex }`; one answer per question |
| `player:leave` | C → S | `{ roomCode }`; immediately frees the nickname and removes the player |
| `host:state` | S → host | Full snapshot: `{ roomCode, phase, topic, playerCount, connectedCount, players, leaderboard, question, reveal, answerCount, paused }` |
| `room:lobby` | S → room | `{ roomCode, topic, phase, playerCount, connectedCount, players: [{ id, nickname, connected }] }` |
| `game:question` | S → room | `{ questionIndex, questionCount, text, options, timePerQuestion, endsAt }`; no `correctIndex` |
| `game:reveal` | S → room | `{ questionIndex, correctIndex, optionCounts: [n, n, n, n] }` |
| `game:leaderboard` | S → room | `{ questionIndex, leaderboard: [{ rank, nickname, score, correctAnswers }] }` |
| `game:answerCount` | S → room | `{ questionIndex, answeredCount, playerCount }` |
| `game:paused` | S → room | `{ reason, reconnectWithinMs, pausedPhase }` when the host disconnects |
| `game:finished` | S → room | `{ roomCode, topic, reason, leaderboard, endedAt }`; `reason` is `completed`, `host_ended` or `host_disconnected` |
| `player:kicked` | S → player | `{ roomCode, reason: "host_kicked", message }`; the client clears its session |
| `game:error` | S → socket | `{ code, message }` |

### Frontend additions

Documented in [`CONTRACT.md`](./CONTRACT.md):

- `host:updateQuestions` — apply host preview edits before the game starts.
- `game:answerCount` — live `{ answeredCount, playerCount }` for the host.
- `player:rejoin` also returns `question`, `reveal`, and `paused` when applicable.
- `host:state` is a full snapshot used to resync a host after a reload or reconnect.
- `player:kicked` tells a removed player why they left the room.

## Game rules

- The host creates a room; players join the lobby with a unique nickname, up to the configured cap.
- All deadlines, answer timing, and scores are calculated on the server. Client timestamps and scores are never trusted.
- A correct answer earns the base score plus a linearly decreasing speed bonus. Incorrect or late answers score zero. Duplicate answers are rejected.
- A question reveals when every connected player has answered or the server timer expires. The host can reveal early.
- Players can reconnect with their `playerToken` inside the grace period. The host can resume with `host:resume`; timers pause while the host is away, and the game ends if the host does not return in time.
- The host can remove a player (`host:kick`) or end the quiz early (`host:end`).
- A lobby that never receives a host connection is deleted after `LOBBY_ROOM_TTL_MS`.
- Finished games are stored in MongoDB (`CompletedGame`) and can be read back through `GET /api/rooms/:roomCode/results`.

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
cd Backend;  npm test    # 19 tests: scoring, HTTP validation, results endpoint, room lifecycle
cd frontend; npm test    # 43 tests: reducer, validation, storage, formatting
```

The frontend suite uses the built-in Node test runner and needs no extra dependencies. It covers the game state machine (questions, answers, reveal scoring, pause, finish, rejoin, reset, host sync, kicks, answer counts), form validation, localStorage session/answer/results validation, and display helpers.

The backend room-manager suite uses an in-memory fake Socket.IO server. It covers host snapshots, joining/leaving/kicking, capacity limits, start guards, answer scoring and distribution, disconnect-triggered reveal, host pause/resume, persistence on end, and orphan-lobby cleanup.

For a real end-to-end check, run the Playwright suite from `frontend`:

```powershell
cd frontend
npx playwright install chromium   # once per machine
npm run e2e
```

It starts its own deterministic OpenAI-compatible mock (`e2e/mock-openai.mjs`, port 4100), the real backend (port 4101, database `quizpop_e2e`), and a production preview build (port 4173), then drives Chromium through the host/player flow. MongoDB must be reachable on `127.0.0.1:27017` (override with `E2E_MONGODB_URI`). The seven specs cover:

- host AI generation with 2 questions, player join from a phone viewport, both rounds answered correctly, results screen, and the persisted `GET /api/rooms/:roomCode/results` record;
- a two-player game showing `Not this time` vs `Nailed it!` and the answer split;
- host ending a quiz early (`reason: "host_ended"`);
- join-form and host-creation validation, unknown room codes;
- host kicking a player, the kicked player's rejoin error screen, and the freed nickname rejoining.

The manual QA matrix (long nicknames, 100 players, rapid taps, slow network, reload mid-question, reconnect/leave) is still documented in [`frontend/README.md`](./frontend/README.md).

GitHub Actions runs both unit suites, the frontend lint/build, the Playwright E2E job (with a MongoDB service container), and both Docker image builds on every push and pull request.

## Production notes

- Room state and timers are held in process memory. Run a single backend instance, or add the Redis Socket.IO adapter and move room/timer state to Redis before scaling horizontally.
- `docker compose up --build` runs MongoDB, the backend, and the nginx-served frontend. The React app is built at image-build time, so pass the public backend URL as `VITE_SERVER_URL`.
- Serve the app over HTTPS and put the backend behind HTTPS as well. Set `CORS_ORIGINS` to the real frontend origin and `TRUST_PROXY` to the number of trusted proxies in front of Express.
- `hostToken` and `playerToken` are bearer secrets. Never log them or send them to other clients.
- Use MongoDB Atlas (or a managed Mongo) in production, and keep `.env` out of version control.
- Routes are lazy-loaded. The entry chunk still contains React, Router, and Socket.IO; inspect Vite's chunk report if it grows further.
- GitHub Actions (`.github/workflows/ci.yml`) runs tests, lint, build, and Docker image builds.

## Known limitations

- Room state, timers, and socket membership live in one Node process. Horizontal scaling needs the Redis Socket.IO adapter plus shared room/timer state.
- No in-game chat, emotes, sound effects, team mode, or question types beyond four-option multiple choice.
- No user accounts or cross-device game history; results are reachable by room code while the Mongo record exists.
- Automated coverage: `node:test` unit/integration suites plus a 7-test Playwright browser E2E suite (`npm run e2e`). Longer manual QA scenarios (100 players, throttled networks, mid-question reloads) remain manual.

## More documentation

- [`frontend/README.md`](./frontend/README.md) — architecture, state model, timer/reconnect design, accessibility, file-by-file map.
- [`CONTRACT.md`](./CONTRACT.md) — additive socket events and payloads.
- `Backend/src/` — `services/roomManager.js` (phases, timers, scoring, reconnection), `services/aiQuestions.js` (LLM schema + retries), `validators/room.js` (payload schemas).
