# tinyworld network protocol (v1)

This document is the contract. It was written **before** any code and both
`server/` and `src/` implement exactly against it. Types live in
`shared/protocol.ts`; the constants named here live in `shared/constants.ts`.

## Transport

- WebSocket (RFC 6455), **text frames only**, one UTF-8 JSON object per frame.
- Endpoint: `ws://<host>/ws` (`wss://` behind TLS). The same Node process also
  serves the built client from `dist/` and answers `GET /healthz`.
- Client frames larger than `MAX_CLIENT_FRAME_BYTES` (2048) are rejected: the
  server closes the socket with code `1009`.
- Server frames are never larger than ~600 bytes (a 4-player snapshot is ~180).
- Handshake version is `1`. A client whose `hello.v` differs receives
  `err(BAD_VERSION)` and the socket is closed with code `1002`.

## Rates

| Thing | Value | Constant |
| --- | --- | --- |
| Server simulation tick | 30 Hz, fixed `dt = 1/30` s | `SIM_HZ` |
| Snapshot broadcast | 15 Hz (every 2nd tick) | `SNAP_EVERY = 2` |
| Client input send rate | ≤ 30 Hz (throttled client-side) | `INPUT_SEND_HZ` |
| Client interpolation delay | 150 ms behind estimated server time | `INTERP_DELAY_MS` |
| Server → client heartbeat | ws ping every 15 s, drop after 2 missed | `HEARTBEAT_MS` |
| Per-socket message cap | 60 frames/s (burst tolerant), then `err(RATE_LIMIT)` | `MSG_RATE_LIMIT` |

## Coordinates and units

- World units are metres. `x` and `z` are the ground plane, `y` is up.
- The island is centred on the origin. `generateWorld(seed)` (in
  `shared/world.ts`) is the single source of truth for terrain, walkability,
  prop placement, player spawn points and item spawn candidates.
- Positions in messages are rounded to 2 decimals (0.01 m) to keep frames small.
- `h` is the heading in radians, `atan2(x, z)`, in `(-pi, pi]`.

## Authority rules

1. A client sends **intent only**: `in` carries a movement vector, nothing
   else. There is no message that sets a position, a score, an item state or
   the round phase — not even for debugging.
2. The server clamps `ax`/`az` to finite numbers, scales the vector to length
   ≤ 1, integrates movement at the fixed tick, blocks movement into deep water
   using the seeded heightmap, and resolves item pickup and scoring.
3. Scores, item existence, round timer and win condition are computed
   exclusively on the server. The client renders what the last snapshot and
   the event stream say.
4. `seq` on `in` is a per-connection monotonically increasing integer used only
   to drop stale inputs (`seq <= lastSeq` is ignored). It is not acknowledged.
5. An `in` frame from a socket that is not in a room is ignored silently.

## Client → server

### `hello` (optional, must be first)

```json
{ "t": "hello", "v": 1, "name": "ada" }
```

`name` is optional, 1–16 chars after trimming, control characters stripped;
anything else is replaced by the default `Player`.

### `create`

```json
{ "t": "create", "name": "ada" }
```

Creates a room and joins it. Reply: `joined`.

### `join`

```json
{ "t": "join", "code": "K7QP", "name": "ada" }
```

`code` is 4 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no `0/O/1/I`),
case-insensitive on input. Errors: `NO_ROOM`, `ROOM_FULL`, `ALREADY_IN_ROOM`.

### `in` (movement intent, ≤ 30 Hz)

```json
{ "t": "in", "seq": 42, "ax": 0.6, "az": -0.8 }
```

`ax`/`az` are the desired world-space direction (already rotated by the
client's camera yaw), each in `[-1, 1]`. The server normalises a vector longer
than 1 and ignores non-finite values.

### `rematch`

```json
{ "t": "rematch" }
```

Valid only while the room phase is `over`; any human in the room may send it.
The server then starts the next round on the following tick instead of waiting
for the automatic restart countdown. Errors: `NOT_IN_ROOM`.

### `ping`

```json
{ "t": "ping", "ts": 1733600000123 }
```

Echoed back verbatim as `pong`; `ts` is opaque to the server.

## Server → client

### `welcome`

```json
{ "t": "welcome", "v": 1, "cid": 7, "simHz": 30, "snapHz": 15, "maxPlayers": 4, "bots": true }
```

Sent once, immediately after the socket opens. `cid` is a per-connection id
(not the room player id). `bots` reports whether the bot feature is enabled.

### `joined`

```json
{
  "t": "joined",
  "code": "K7QP",
  "you": 2,
  "seed": 3141592653,
  "round": 1,
  "phase": "play",
  "left": 120,
  "target": 10,
  "players": [
    { "id": 2, "name": "ada", "bot": false, "x": 3.25, "z": -8.5, "h": 0, "s": 0 }
  ],
  "items": [ { "id": 0, "x": -12.4, "z": 6.75 } ]
}
```

Full room state. `seed` is an unsigned 32-bit integer; the client regenerates
the island from it and may verify that the item positions match the ones the
server sent. `items` lists the currently active items only (collected items
are absent and come back via `item_spawn`).

### `snap` (15 Hz)

```json
{
  "t": "snap",
  "tk": 1234,
  "tm": 1733600000123,
  "left": 91.2,
  "p": [ { "i": 2, "x": 3.25, "z": -8.5, "h": 1.57, "s": 3 } ]
}
```

`tk` is the server tick counter, `tm` is the server wall clock in ms (used by
the client to interpolate), `left` is the remaining round time in seconds
(one decimal). One entry per player currently in the room, ordered by id.

### `player_join`

```json
{ "t": "player_join", "p": { "id": 3, "name": "Pebble", "bot": true, "x": -6, "z": 2, "h": 0, "s": 0 } }
```

### `player_leave`

```json
{ "t": "player_leave", "id": 3 }
```

### `item_pick`

```json
{ "t": "item_pick", "id": 5, "by": 2, "s": 4 }
```

Item `5` was collected by player `2`, whose score is now `4`.

### `item_spawn`

```json
{ "t": "item_spawn", "id": 17, "x": 4.5, "z": -9.25 }
```

A new item appears. Item ids are unique per round and never reused within a
round.

### `over`

```json
{ "t": "over", "round": 1, "winner": 2, "scores": [ { "id": 2, "s": 10 } ], "restartIn": 12 }
```

`winner` is `null` for a draw (round timer expired with a tied top score).
`restartIn` is the number of seconds until the server starts the next round
automatically.

### `round`

```json
{
  "t": "round",
  "round": 2,
  "seed": 2718281828,
  "left": 120,
  "players": [ { "id": 2, "x": 3.25, "z": -8.5, "h": 0, "s": 0 } ],
  "items": [ { "id": 0, "x": -12.4, "z": 6.75 } ]
}
```

A new round started: new seed, scores reset, players re-spawned. The client
must regenerate the island from `seed`.

### `pong`

```json
{ "t": "pong", "ts": 1733600000123 }
```

### `err`

```json
{ "t": "err", "code": "ROOM_FULL", "msg": "room K7QP is full" }
```

| code | meaning | socket |
| --- | --- | --- |
| `BAD_JSON` | frame was not valid JSON / not an object | open |
| `BAD_TYPE` | unknown or missing `t` | open |
| `BAD_VERSION` | `hello.v` is not 1 | closed (1002) |
| `NO_ROOM` | unknown room code | open |
| `ROOM_FULL` | room already has `MAX_PLAYERS` players | open |
| `ALREADY_IN_ROOM` | `create`/`join` while already in a room | open |
| `NOT_IN_ROOM` | `rematch` without a room | open |
| `RATE_LIMIT` | more than `MSG_RATE_LIMIT` frames in one second | closed (1008) |
| `TOO_BIG` | frame above `MAX_CLIENT_FRAME_BYTES` | closed (1009) |

## Round rules (server side)

- `ROUND_SECONDS = 120`, `TARGET_SCORE = 10`, `MAX_PLAYERS = 4`.
- `ITEM_COUNT = 14` items are active at round start; a picked item respawns
  after `ITEM_RESPAWN_SECONDS = 3` at a seeded candidate position that is at
  least 4 m from every player.
- Pickup radius `PICK_RADIUS = 1.2` m (centre to centre, in the xz plane).
- A round ends when a player reaches `TARGET_SCORE` or the timer hits 0. The
  winner is the top scorer; equal top scores are a draw (`winner: null`).
- After `over` the server starts the next round automatically after
  `RESTART_DELAY_SECONDS = 12`, or sooner if a human sends `rematch`.
- The room is deleted when it holds no players (bots leave with their room).

## Bot player

If `bots` is enabled (default: on, `BOTS=1`), a room that contains at least
one human and fewer than `MAX_PLAYERS` players gets one server-side bot. The
bot produces the same `in` intent (an `ax`/`az` vector) that a human client
would send and goes through the identical simulation path — it has no special
case in movement, pickup or scoring. Humans always take priority: when a human
joins a full room that contains a bot, the bot is removed first.

## Interpolation (client side)

The client keeps the last 32 snapshots, estimates server time as
`performance.now() + offset` (offset = min RTT-filtered value from `ping`/
`pong`), and renders the world at `estimatedServerTime - INTERP_DELAY_MS`,
linearly interpolating position and shortest-arc heading between the two
bracketing snapshots. No extrapolation: if the render time runs past the
newest snapshot the client holds the last known pose.
