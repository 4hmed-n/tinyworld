# Tinyworld

[Play Tinyworld](https://4hmed-n.github.io/tinyworld/)

Choose **Create multiplayer room**, then copy the invite link or share the code. Up to four players join a room. Collect gold orbs using WASD, arrow keys or touch controls. Your marker is red. Other players appear in blue. Online rounds last two minutes. Open the base link to play solo.

The GitHub Pages client uses a persistent WebSocket to a Cloudflare Worker. D1 coordinates room state across connections. After three failed connections, the client falls back to HTTP for that session. Movement is predicted locally and reconciled with the server. The server checks speed, terrain and pickups. Disconnected players time out after 16 seconds.

Use Node 24 and npm ci. Run npm run check for the client build, type checks and tests. For local multiplayer, set VITE_MULTIPLAYER=1 before npm run dev to use the bundled WebSocket server with the Vite proxy. The hosted API accepts the production Pages origin.
