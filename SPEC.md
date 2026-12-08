# tinyworld — specification

The text below is the original task specification, verbatim.

---

Build "tinyworld": a small multiplayer browser game with zero asset files.
Stack: Vite + TypeScript + three.js, Node + ws (WebSockets) server, Vitest. All visuals procedural (primitives, shaders, generated textures); no models, images or audio files.
Scope:
- Room codes: create/join a room of up to 4 players.
- Simple loop: collect items on a procedurally generated island (seeded, so all clients generate the same map from one seed).
- Server-authoritative positions and scoring; client-side interpolation.
- Touch controls + keyboard + gamepad.
- Build output must stay under 500 KB gzipped; publish the number in the README and enforce it with a CI check.
Out of scope: accounts, matchmaking, chat.
Acceptance: unit tests for seed generation and score logic; two-client integration test; deployed (client on GitHub Pages or Vercel, server on any free host); README with GIF, network protocol section, size budget.
Plan the message protocol first and show it to me before coding.

Playbook note [R4] (required): "Empty-room problem: an Indie Hackers post from Sep 2026 is titled 'I built a global chat. Now I have to solve the empty room problem.' A recruiter who opens tinyworld alone sees an empty room. Add a bot player or a solo mode so the demo works with one visitor."
