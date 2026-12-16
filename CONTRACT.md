# Socket contract — frontend additions

This file documents the **additive** Socket.IO contract used by the React client.
Existing events, payloads, and HTTP routes remain available; see `README.md` for the
full API surface.

All client → server events use an acknowledgement:

```json
{ "ok": true, "data": { } }
```

or

```json
{ "ok": false, "error": { "code": "ERROR_CODE", "message": "Human readable" } }
```

Errors are also emitted to the requesting socket as `game:error` with
`{ "code": "...", "message": "..." }`.

Codes used by the added events include `INVALID_PAYLOAD`, `ROOM_NOT_FOUND`,
`ROOM_FINISHED`, `INVALID_GAME_STATE`, `HOST_ONLY`, `PLAYER_NOT_FOUND`,
`ROOM_FULL`, `NICKNAME_TAKEN`, `NO_PLAYERS`, `ANSWER_TOO_LATE`,
`ANSWER_ALREADY_SUBMITTED`, and `RATE_LIMITED`.

## Client → server events

### `host:updateQuestions`

Replaces the generated question set while the room is still in the `lobby` phase.
Only the connected host socket is allowed. The host must call `host:join` first.
The server validates the full set and atomically swaps it in, so a partially
edited set is never used.

```json
{
  "roomCode": "ABC123",
  "questions": [
    {
      "text": "Which planet is known as the Red Planet?",
      "options": ["Venus", "Mars", "Jupiter", "Mercury"],
      "correctIndex": 1
    }
  ]
}
```

Constraints:

- `roomCode`: exactly six characters matching `^[A-Z0-9]{6}$`.
- `questions`: 1–50 items.
- `text`: trimmed, 1–1000 characters.
- `options`: exactly four trimmed, non-empty strings, each 1–500 characters.
- `correctIndex`: integer 0–3.

Acknowledgement data: `{ "questionCount": 10 }`.

### `host:reveal`

```json
{ "roomCode": "ABC123" }
```

Reveals the current question immediately instead of waiting for the timer or all
answers. Only the connected host is allowed. Fails with `INVALID_GAME_STATE` when
the room is not in the `question` phase. Acknowledgement data:
`{ "questionIndex": 2 }`.

### `host:end`

```json
{ "roomCode": "ABC123" }
```

Ends the quiz for everyone. The room moves to `finished`, final standings are
broadcast as `game:finished`, and the result is persisted when the game had
started. Acknowledgement data: `{ "ended": true }`.

### `host:kick`

```json
{ "roomCode": "ABC123", "nickname": "Quizzy McBuzz" }
```

Removes a player by nickname (case-insensitive). The target receives
`player:kicked` and the room receives updated lobby/leaderboard/answer-count
events. Only the connected host is allowed. Fails with `PLAYER_NOT_FOUND` if the
nickname is already gone. Acknowledgement data: `{ "nickname": "Quizzy McBuzz" }`.

### `player:leave`

```json
{ "roomCode": "ABC123" }
```

Removes the calling player immediately, without waiting for the reconnect grace
period. In the lobby this frees the nickname; during a game it updates the
leaderboard and answer count. Acknowledgement data:
`{ "left": true, "nickname": "Quizzy McBuzz" }`.

## Extended acknowledgements

### `player:rejoin`

`player:rejoin` now returns the current question, reveal, and pause state when
applicable. Existing fields are unchanged.

Additional fields:

```json
{
  "question": {
    "questionIndex": 2,
    "questionCount": 10,
    "text": "…",
    "options": ["…", "…", "…", "…"],
    "timePerQuestion": 20,
    "endsAt": "2026-12-06T12:00:20.000Z"
  },
  "reveal": {
    "questionIndex": 2,
    "correctIndex": 1,
    "optionCounts": [4, 17, 3, 1]
  },
  "paused": {
    "reason": "host_disconnected",
    "reconnectWithinMs": 30000,
    "pausedPhase": "question"
  }
}
```

- `question` is returned in both the `question` and `reveal` phases. During a
  reveal it has no `endsAt` (the timer is no longer running) but still carries
  the text and options, so the reveal screen can show the correct answer.
- `reveal` is only set in the `reveal` phase; `paused` is only set in the
  `paused` phase.

Each is `null` outside its phase. This lets a reconnecting player recover the
question, the last reveal, or the pause overlay without waiting for a new
broadcast.

### `host:join`

`host:join` returns a full snapshot (also emitted as `host:state`) so a host can
resync after a reload or reconnect:

```json
{
  "roomCode": "ABC123",
  "phase": "question",
  "topic": "space",
  "playerCount": 25,
  "connectedCount": 24,
  "players": [{ "id": "…", "nickname": "Ada", "connected": true }],
  "leaderboard": [{ "rank": 1, "nickname": "Ada", "score": 2400, "correctAnswers": 3 }],
  "question": { "questionIndex": 2, "questionCount": 10, "text": "…", "options": ["…"], "timePerQuestion": 20, "endsAt": "…" },
  "reveal": null,
  "answerCount": { "questionIndex": 2, "answeredCount": 12, "playerCount": 24 },
  "paused": null
}
```

## Server → room events

### `game:answerCount`

Broadcast whenever the answer count changes: a new question starts, a player
submits an answer, a player disconnects, reconnects, leaves, or is kicked, and
when the question is revealed.

```json
{
  "questionIndex": 2,
  "answeredCount": 37,
  "playerCount": 100
}
```

- `answeredCount`: connected players who submitted an answer for `questionIndex`.
- `playerCount`: connected players currently in the room and not expired.
- It never includes answer choices, nicknames, or correct answers.

### `room:lobby`

Now includes stable player ids, connection state, and counts:

```json
{
  "roomCode": "ABC123",
  "topic": "space",
  "phase": "lobby",
  "playerCount": 2,
  "connectedCount": 1,
  "players": [
    { "id": "…", "nickname": "Ada", "connected": true },
    { "id": "…", "nickname": "Grace", "connected": false }
  ]
}
```

The host UI renders away players and can kick them; clients that only read
`players` as nicknames should fall back to the old shape.

### `game:reveal`

Now includes the distribution of answers for the question:

```json
{
  "questionIndex": 2,
  "correctIndex": 1,
  "optionCounts": [4, 17, 3, 1]
}
```

`optionCounts[i]` is the number of non-expired players who chose option `i`.
The host shows it as an answer split; players can ignore it.

### `game:paused`

Adds the phase that will resume:

```json
{
  "reason": "host_disconnected",
  "reconnectWithinMs": 30000,
  "pausedPhase": "question"
}
```

### `game:finished`

Adds the topic and an explicit end reason:

```json
{
  "roomCode": "ABC123",
  "topic": "space",
  "reason": "host_ended",
  "leaderboard": [{ "rank": 1, "nickname": "Ada", "score": 2400, "correctAnswers": 8 }],
  "endedAt": "2026-12-06T12:00:00.000Z"
}
```

`reason` is `completed`, `host_ended`, or `host_disconnected`.

### `player:kicked`

Sent only to the removed player:

```json
{
  "roomCode": "ABC123",
  "reason": "host_kicked",
  "message": "The host removed you from the room."
}
```

The client clears its saved session and shows a terminal notice.

## HTTP results endpoint

`GET /api/rooms/:roomCode/results` returns the persisted final standings:

```json
{
  "roomCode": "ABC123",
  "topic": "space",
  "reason": "completed",
  "leaderboard": [{ "rank": 1, "nickname": "Ada", "score": 2400, "correctAnswers": 8 }],
  "endedAt": "2026-12-06T12:00:00.000Z"
}
```

- Returns `404 RESULTS_NOT_FOUND` when the room code has no saved game.
- Returns `400 INVALID_PAYLOAD` when the code is not six letters/digits.
- Rate limited to 60 lookups per IP per minute.

## Unchanged events used by the client

`host:start`, `host:resume`, `player:join`, `player:answer`, `host:state`,
`game:question`, `game:leaderboard`, `game:error`.

The frontend also uses `POST /api/rooms` and `GET /health` from the existing
HTTP API.
