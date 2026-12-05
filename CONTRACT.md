# Socket contract — frontend additions

This file documents the **additive** Socket.IO contract used by the React client.
Existing events, payloads, and HTTP routes are unchanged; see `README.md` for those.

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

## New client → server event

### `host:updateQuestions`

Replaces the generated question set while the room is still in the `lobby` phase.
Only the connected host socket is allowed. The host must call `host:join` first.
The server validates the full set and atomically swaps it in, so a partially
edited set is never used.

Payload:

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

Constraints (server-validated):

- `roomCode`: exactly six characters matching `^[A-Z0-9]{6}$`.
- `questions`: 1–50 items.
- `text`: trimmed, 1–1000 characters.
- `options`: exactly four trimmed, non-empty strings, each 1–500 characters.
- `correctIndex`: integer 0–3.

Acknowledgement data:

```json
{ "questionCount": 10 }
```

Possible errors: `INVALID_PAYLOAD`, `ROOM_NOT_FOUND`, `HOST_ONLY`,
`INVALID_GAME_STATE` (room has already started), `RATE_LIMITED`.

## New server → room event

### `game:answerCount`

Broadcast to the room whenever the answer count changes: a new question starts,
a player submits an answer, a player disconnects or reconnects during a
question, and when the question is revealed.

Payload:

```json
{
  "questionIndex": 2,
  "answeredCount": 37,
  "playerCount": 100
}
```

- `answeredCount`: players who submitted an answer for `questionIndex`.
- `playerCount`: players currently in the room and not expired.
- It never includes answer choices, nicknames, or correct answers.

## Extended acknowledgement (no new event)

`player:rejoin` now also returns the last reveal when the room is in the
`reveal` phase. Existing fields are unchanged.

Additional field:

```json
{
  "reveal": {
    "questionIndex": 2,
    "correctIndex": 1
  }
}
```

`reveal` is `null` in every other phase. This lets a player who reconnects
during a reveal still see the correct answer. The server does not re-broadcast
`game:reveal` to the room, so connected clients do not receive duplicates.

## Unchanged events used by the client

`host:join`, `host:start`, `host:resume`, `player:join`, `player:rejoin`,
`player:answer`, `host:state`, `room:lobby`, `game:question`, `game:reveal`,
`game:leaderboard`, `game:paused`, `game:finished`, `game:error`.

The frontend also uses `POST /api/rooms` and `GET /health` from the existing
HTTP API.
