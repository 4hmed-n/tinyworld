# tinyworld

Multiplayer browser game on a seeded procedural island. Zero asset files — all visuals are procedural.

## Features

- Room codes for up to 4 players
- Server-authoritative positions and scoring
- Seeded island generation (same seed = same map)
- Bot player fills empty rooms
- Power-ups (speed, shield, magnet)
- Weather system (rain, snow, fog)
- Time reversal mechanic
- Leaderboard

## Getting Started

```bash
npm install
npm run dev
```

## Architecture

```
shared/    Protocol types, world generation, power-ups, weather
server/    Node + ws server, authoritative simulation
src/       Vite + three.js client
```

The server runs the simulation at 30 Hz and broadcasts snapshots at 15 Hz. Clients send input only — never positions or scores.

## Network Protocol

Text frames with JSON. See `docs/PROTOCOL.md` for message types.

## Controls

- WASD or arrow keys to move
- Collect gold items for points

## License

MIT
