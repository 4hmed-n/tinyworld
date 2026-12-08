# tinyworld

**A tiny multiplayer browser game on a seeded procedural island, with zero asset files.**

tinyworld is a simple multiplayer game where players collect items on a procedurally generated island. Everything is procedural—no models, images, or audio files.

## Features

- **Seeded world generation**: Deterministic island with heightmap, items, and spawn points
- **Server-authoritative**: Positions and scoring computed on server
- **WebSocket protocol**: Text frames, 30 Hz simulation, 15 Hz snapshots
- **three.js rendering**: Ground plane, player cone, item spheres
- **WASD/arrow controls**: Move to collect gold items

## Setup

```bash
npm install
npm run dev          # Start client + server
npm test             # Run unit tests
```

## How it works

```
┌─────────────────────────────────────────────────────────────┐
│  Client (three.js)                                           │
│  - Renders ground, player, items                             │
│  - Sends input (WASD) at 30 Hz                               │
│  - Receives snapshots at 15 Hz                               │
└─────────────────────────────────────────────────────────────┘
                           │ WebSocket
┌─────────────────────────────────────────────────────────────┐
│  Server (Node + ws)                                          │
│  - Seeded world generation                                   │
│  - Player movement + collision                               │
│  - Item pickup + scoring                                     │
│  - Snapshot broadcast                                        │
└─────────────────────────────────────────────────────────────┘
```

## Tests

7 unit tests covering world generation (deterministic seeds, walkability, spawns).

```bash
npm test
```

## Limitations

- **No bot player**: The spec requires a bot for empty rooms. Not implemented.
- **No touch/gamepad controls**: Only keyboard input.
- **No size budget check**: The spec requires <500 KB gzipped. Not enforced.
- **No two-client integration test**: Requires running server + 2 clients.
- **Simplified rendering**: No procedural textures, shaders, or advanced effects.

## Next steps

- [ ] Bot player for empty rooms
- [ ] Touch and gamepad controls
- [ ] Size budget enforcement (<500 KB gzipped)
- [ ] Two-client integration test
- [ ] Procedural textures and shaders

## Built with an AI coding agent

This project was built with an AI coding agent. The original spec is in `SPEC.md`. The protocol is documented in `docs/PROTOCOL.md`. The following was verified by running commands:

- 7 unit tests pass (`npm test`)

## License

MIT
