# Quizpop — frontend

A real-time, multiplayer Kahoot-style quiz client. Built with **React (plain JavaScript/JSX)**, **Vite**, **Tailwind CSS v4**, **React Router**, and **Socket.IO**.

The app talks to the existing quiz backend in `../Backend` and uses a small **additive** socket contract documented in `../CONTRACT.md`. There is no mock quiz data in the app.

---

## Quick start

### 1. Backend

The backend needs MongoDB and an OpenAI-compatible API key.

```bash
cd ../Backend
touch .env
# edit .env: set MONGODB_URI and OPENAI_API_KEY
npm install
npm run dev
```

Backend defaults to `http://localhost:4000`.
Its `CORS_ORIGINS` must include the frontend origin (`http://localhost:5173`).

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

`.env`:

```env
VITE_SERVER_URL=http://localhost:4000
```

If `VITE_SERVER_URL` is omitted, the app falls back to `http://localhost:4000`.

### Scripts

```bash
npm run dev      # Vite dev server
npm run build    # production build
npm run preview  # preview the build
npm run lint     # oxlint
npm run test     # Node test runner (reducer, validation, storage, format)
npm run e2e      # Playwright browser E2E (boots its own stack, see below)
npm run e2e:ui   # Playwright UI mode
```

### Tests

`npm run test` uses the built-in Node test runner — no extra dependencies:

- `test/reducer.test.js` — game state machine (questions, answers, reveal scoring, pause, finish, rejoin, reset, host snapshots, kicks, answer counts)
- `test/validation.test.js` — room code, nickname, topic, question count/time, question shape
- `test/storage.test.js` — localStorage session/answer/results validation with an in-memory store
- `test/format.test.js` — score formatting, initials, ordinals, truncation, pluralization, end-reason labels

The suite currently has 43 tests. GitHub Actions runs it along with lint and the production build.

### End-to-end tests (Playwright)

`npm run e2e` drives the real browser flow: host creates a quiz, a player joins on a phone-sized viewport, both play the rounds, and the browser asserts the results screen **and** the persisted MongoDB record through `GET /api/rooms/:roomCode/results`. The spec also covers join/creation validation, host kick, early end, and a two-player game.

The suite is self-contained: `playwright.config.js` starts three servers on dedicated ports so it never collides with your dev servers or a real OpenAI key:

| Port | Process | Notes |
| --- | --- | --- |
| `4100` | `e2e/mock-openai.mjs` | Deterministic OpenAI-compatible stub (`/v1/chat/completions`) |
| `4101` | `../Backend` (`npm start`) | Real backend; DB `quizpop_e2e` on `127.0.0.1:27017` |
| `4173` | `npm run build && npm run preview` | Production build pointed at `http://127.0.0.1:4101` |

Prerequisites: MongoDB reachable on `127.0.0.1:27017` (override with `E2E_MONGODB_URI`), `npm install`, and a Playwright browser (`npx playwright install chromium`). On Linux CI, `npx playwright install --with-deps chromium` installs system libraries too.

The mock server returns `Right answer N` at index `N % 4`, so browser tests can click the known correct option by text. Because the backend rate-limits room creation to 10 per IP per hour, each E2E run starts fresh backend processes and shares a single worker.

Playwright reports are written to `playwright-report/` and traces/screenshots to `test-results/` on failure; both are gitignored. The GitHub Actions `e2e` job starts a MongoDB service container, installs Chromium, runs `npm run e2e`, and uploads the report.

---

## Screens and routes

| Route | Role | Screen |
| --- | --- | --- |
| `/` | anyone | Home / choose host or play |
| `/host` | host | AI quiz creation, preview, inline editing |
| `/host/lobby` | host | Room code, live player list, start |
| `/host/game` | host | Live question, answer count, reveal, pause |
| `/play` | player | Room code + nickname join |
| `/play/lobby` | player | Waiting room, live player list |
| `/play/game` | player | Tap-to-answer question, locked answer, reveal |
| `/results` | host/player | Podium, own result, full standings |
| `*` | anyone | Not-found page |

Phase changes are routed automatically. A signed-in host/player cannot get stranded on the wrong screen: `usePhaseRouting` moves them to the route for the current server phase (lobby, question/reveal, or finished).

---

## Design system

**“Game Show Studio”** — playful, high-contrast, paper-and-ink, but not a template.

- **Type pair:** Bricolage Grotesque Variable (display) + DM Sans Variable (body), self-hosted with Fontsource.
- **Palette:** paper `#f6f1e7`, ink `#15131c`, lime `#c9f24b`, coral `#ff6b5b`, sky `#5bc8f5`, violet `#a08cff`, amber `#ffc857`.
- **Shape:** 2px ink borders, 12/16/24/32px radii, hard offset shadows.
- **Interaction:** large tap targets (buttons are at least 44px high; options are 92px+), no tap highlight, no input zoom (`16px` inputs), safe-area-aware padding.
- **Motion:** only transform/opacity; page rise, option pop, podium rise, FLIP leaderboard reordering, skeletons. Everything is disabled or shortened under `prefers-reduced-motion: reduce`.

---

## Architecture

### Socket lifecycle

`socket.io-client` is created once in `src/lib/socket.js` with `autoConnect: false`, infinite reconnection, and websocket/polling fallback.

`GameProvider`:

- registers every listener in one effect and removes the same references on cleanup;
- saves host/player credentials and room code in `localStorage`;
- on boot, rejoins automatically with `host:join` or `player:rejoin`;
- re-runs rejoin after any reconnect;
- exposes actions (`createRoom`, `openHostRoom`, `joinRoom`, `startGame`, `endGame`, `revealNow`, `kickPlayer`, `submitAnswer`, `retryAnswer`, `leave`) and a single reducer-driven state object.

The app deliberately does **not** use React StrictMode, because double-invoked effects would create two socket connections and two rejoin attempts in development.

### State

`src/game/reducer.js` is the state machine:

- connection / bootstrap status;
- role, room code, topic, phase;
- player details (nickname + connected), answer count, question, reveal, leaderboard;
- own selected answer and confirmation status;
- final results, pause state, errors;
- host snapshots and kicked/removed notices.

Reveal results are derived from the leaderboard: the app compares the player’s score at question start with their score after reveal to compute points, and reads rank/correct count from the server board.

### Timer

There is no trusting a local interval for the deadline:

- the server sends `endsAt` with every `game:question`;
- `useServerTimer` calculates the remaining time from `Date.now()` → `endsAt` on each animation frame;
- the progress bar is scaled with a transform, not by animating width;
- countdown text updates only when the whole second changes;
- the player screen locks answer buttons when time expires.

The reveal screen uses a local 3-second “next question” countdown because the server’s next-question delay is a server constant.

### Reconnection

- Session and answer are persisted in `localStorage`.
- On reload or reconnect the client calls `player:rejoin` / `host:join` with the saved token.
- During a question, the player’s selected answer is restored from storage.
- During a reveal, the backend’s extended `player:rejoin` response includes the reveal, so a reconnecting player still sees the correct answer.
- A host reconnect resumes a paused room (`host:join` → `host:resume` when phase is `paused`).
- Host snapshots (`host:state`) restore the full player list, counts, question, reveal, and pause state after a reload.
- A “Reconnecting…” banner appears while the socket is down, with a manual retry.
- If rejoin fails, the user gets a dedicated error screen instead of a broken game screen.

### Persistence

| Key | Purpose |
| --- | --- |
| `quizpop.session.v1` | role, room code, tokens, nickname, host quiz config |
| `quizpop.answer.v1.<roomCode>` | current question index + selected answer |
| `quizpop.results.v1.<roomCode>` | final results payload |

Results survive a reload so a player/host can return to the final board. If the device has no saved result, the Results screen falls back to `GET /api/rooms/:roomCode/results` and refreshes the local copy from MongoDB.

### Accessibility and mobile

- Semantic headings, labels, `aria-live` regions, `role="status"`/`role="alert"`, timer label.
- Visible focus rings, 2px high-contrast borders, text alternatives for icon-only actions.
- Safe-area padding (`env(safe-area-inset-*)`), `min-h-dvh`, 390px-first layouts, wrapping long names, truncation in dense lists.
- No horizontal scrolling at 320–390px, including 24-character nicknames and long option text.
- Answer taps are guarded by a synchronous ref lock, so rapid taps only submit once.

---

## Break-UI verification

Verified against the real backend (MongoDB + a local OpenAI-compatible stub, so no paid API calls) with Playwright and real Chrome:

| Case | Result |
| --- | --- |
| 24-character nickname | Wraps in the player lobby; truncates in chips, podium, leaderboard, and own-result card; no horizontal overflow at 390px. |
| 100 players | 100 real Socket.IO clients joined one room; host lobby rendered 100 chips, question showed `50 / 100` then all-in, reveal worked, final board returned 100 rows. |
| Rapid taps | Multiple option clicks fired in one tick; only one answer was accepted and the UI stayed on the locked state. |
| Slow network | Health and Socket.IO requests delayed ~1.8s; “Checking server…” state appeared, then “Server ready”, with no layout shift. |
| Reload mid-question | Player reloaded during question 2; session rejoin restored the room and current question, then the answer was accepted. |
| Reconnect/leave flows | “Play again” / “Host another quiz” correctly clear state and leave the finished room. |

`npm run lint` passes with warnings only; `npm run build` succeeds. Routes are loaded with `React.lazy`, so screens ship as separate chunks; the entry chunk still contains React, Router, and Socket.IO and may exceed Vite’s 500kB advisory.

---

## Backend additions used

Documented in `../CONTRACT.md`:

- `host:updateQuestions` — apply host preview edits before the game starts.
- `host:reveal`, `host:end`, `host:kick` — host controls during a game.
- `player:leave` — free a nickname immediately.
- `game:answerCount` — live `{ answeredCount, playerCount }` for the host.
- `host:state` — full snapshot for host resync.
- `player:rejoin` now also returns `question`, `reveal`, and `paused`.
- `game:reveal` includes `optionCounts`; `game:finished` includes a reason.
- `player:kicked` — terminal notice for a removed player.
- `GET /api/rooms/:roomCode/results` — final standings fallback.

Existing events, payloads, and backend tests remain compatible. The backend suite covers scoring, HTTP validation, the results endpoint, and the room lifecycle.

---

## File-by-file

### Root

- `index.html` — document shell, viewport/theme metadata, favicon, title/description.
- `vite.config.js` — React + Tailwind v4 Vite plugins.
- `VITE_SERVER_URL` is optional and defaults to `http://localhost:4000`.
- `package.json` — scripts and dependencies (no TypeScript).
- `public/favicon.svg` — Quizpop four-tile mark.
- `playwright.config.js` — E2E ports, Chromium project, and the mock/backend/preview `webServer` trio.
- `e2e/mock-openai.mjs` — deterministic OpenAI-compatible stub for E2E.
- `e2e/helpers.js` — shared host-create / room-code / player-join helpers.
- `e2e/game.spec.js` — full live game, two-player game, and early host-end specs.
- `e2e/lobby.spec.js` — join/creation validation, unknown room, and host-kick specs.

### `src/`

- `main.jsx` — loads fonts + global CSS, creates the React root.
- `index.css` — Tailwind import, `@theme` tokens (colors, radii, shadows, animations), base reset, safe-area utilities, paper grid, reduced-motion rules.
- `App.jsx` — router, provider, phase routing, boot/rejoin gates, role guards, results route, global banners, error boundary, lazy-loaded screens.

### `src/lib/`

- `config.js` — reads `VITE_SERVER_URL`, trims trailing slashes, exposes dev flag.
- `socket.js` — one Socket.IO client, ack helper with typed timeout errors, connection waiter.
- `api.js` — `POST /api/rooms` with 75s abort, `GET /health`, `GET /api/rooms/:roomCode/results`, response shape validation, friendly API errors.
- `storage.js` — safe localStorage read/write/remove, session validation, answers, results, leaderboard snapshots.
- `validation.js` — room code normalization/validation, nickname, topic, question count/time, quiz question validation, integer clamp.
- `format.js` — score formatting, initials, ordinals, reason labels, truncation, pluralization.

### `src/game/`

- `reducer.js` — initial state and all state transitions (connection, host state snapshots, join/rejoin, question, reveal, leaderboard, answer status, pause, finish, kick/removal, errors, reset).
- `GameContext.jsx` — socket listener registration/cleanup, auto-rejoin, host/player actions, answer locking, persistence, results fallback, global state provider.
- `usePhaseRouting.js` — maps server phase → route and navigates automatically.
- `useServerTimer.js` — `endsAt`-driven countdown + transform-based progress bar; also local reveal countdown.
- `useReducedMotion.js` — reactive `prefers-reduced-motion` hook.

### `src/components/`

- `Alert.jsx` — error/warning/info/success inline messages with optional action.
- `AnswerCount.jsx` — host live answered/total card with progress bar and “All in!” state.
- `Avatar.jsx` — deterministic color tile with initials from a nickname.
- `BootScreen.jsx` — initial restore/rejoin screen with retry and back-home.
- `Button.jsx` — shared variants/sizes, loading spinner, optional icons, full-width support.
- `Card.jsx` — `Card` (tones/padding) and `Stage` (large game surface).
- `ConnectionBanner.jsx` — fixed reconnecting/offline banner with retry.
- `EmptyState.jsx` — reusable empty/placeholder panel.
- `ErrorBoundary.jsx` — top-level render-error fallback with a reload action.
- `Input.jsx` — labelled input with hint, error, left/right slots, 16px text.
- `LeaderboardList.jsx` — ranked rows, own-player highlight, correct-answer count, trend arrows, FLIP reorder animation, own-rank row when outside the top slice.
- `Logo.jsx` — Quizpop wordmark and four-tile logo mark.
- `OptionButton.jsx` — A/B/C/D answer tile with idle/selected/correct/wrong/dimmed states.
- `PausedOverlay.jsx` — host-disconnect overlay with reconnect countdown and leave action.
- `PlayerChips.jsx` — live lobby chips with away state and an optional remove button.
- `Podium.jsx` — top-three podium with staggered rise animation and empty seats.
- `RejoinError.jsx` — friendly terminal rejoin failure screen.
- `RoomCode.jsx` — six-character code, copy-code, copy-join-link, and a scannable QR code.
- `ServerErrorBanner.jsx` — global dismissible server error toast.
- `Shell.jsx` — `Page`, `Container`, `Screen`, `TopBar`, `FooterNote` layout primitives.
- `Spinner.jsx` — accessible loading spinner.
- `Textarea.jsx` — labelled multi-line editor used for question editing.
- `Timer.jsx` — host countdown display using `useServerTimer` (kept in sync with `endsAt`).

### `src/screens/`

- `Home.jsx` — landing page with host/play entry cards and a static illustrative game card (decorative, not mock data).
- `Join.jsx` — room code/nickname form, server health check, field-level error mapping.
- `HostCreate.jsx` — topic/count/time controls, AI generation, generated question preview, inline editing, save validation, open-lobby flow.
- `HostLobby.jsx` — room code sharing/QR, quiz summary, live players with away state and kick, start guards, end lobby.
- `PlayerLobby.jsx` — personal waiting screen, room code, live player list, leave flow.
- `HostGame.jsx` — host question view, server timer, live answer count, reveal-now, end quiz, paused state.
- `PlayerGame.jsx` — mobile answer flow, answer lock, confirmation/error/retry states, server timer, reveal and pause.
- `RevealView.jsx` — correct answer, player result card, answer split, answer review, top-5 standings, next-question countdown; handles reconnecting into a reveal.
- `Results.jsx` — final podium, own result/rank, host summary, full standings, remote-results fallback, play-again/home actions.
- `NotFound.jsx` — 404 with routes back into the app.

### Backend files touched (additive)

- `Backend/src/validators/room.js` — `updateQuestionsSchema`, `leavePlayerSchema`, `kickPlayerSchema`.
- `Backend/src/sockets/handlers.js` — registers host controls, leave, and IP join throttling.
- `Backend/src/services/roomManager.js` — host snapshots, question editing, reveal/end/kick/leave, capacity, answer counts, pause/resume, cleanup.
- `Backend/src/routes/rooms.js` — results endpoint.
- `CONTRACT.md` — documents the new events/fields.

---

## Notes

- The app is JavaScript/JSX only; no `.ts`/`.tsx` files or TypeScript config remain.
- All quiz content comes from the backend AI at runtime. The home-page game card and example topic chips are illustrative UI, not stored quiz data.
- Routes are lazy-loaded; the entry chunk still contains React, Router, and Socket.IO. Host/game/results screens are emitted as separate Vite chunks.
- A top-level error boundary catches unexpected render errors and offers a reload instead of a blank page.
