# Tinyworld

[Play solo](https://4hmed-n.github.io/tinyworld/)

Move with WASD or the arrow keys. Collect the gold orbs. The red marker is yours.

## Multiplayer

Use Node 24 with npm. Run `npm ci` and then `npm run dev`. Open the printed URL in two tabs.
Append `?room=forest` to join a named room. Up to four players share a seeded map,
with the server checking movement and scoring at 30 Hz. Scores reset every two minutes.

The static build runs solo. To host multiplayer, set VITE_MULTIPLAYER=1 at build time,
serve dist, run the compiled server with npm run build:server and npm start, and proxy
/ws to the server on port 3000 with WebSocket upgrades enabled.
