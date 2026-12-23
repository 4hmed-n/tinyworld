/**
 * tinyworld server: WebSocket + HTTP.
 */

import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "http";
import { generateWorld, isWalkable } from "../shared/world.js";
import type { ClientMessage, PlayerState, ItemState, Snapshot } from "../shared/protocol.js";

const PORT = Number(process.env.PORT) || 3000;
const SIM_HZ = 30;
const SNAP_EVERY = 2;

interface Room {
  id: string;
  seed: number;
  world: ReturnType<typeof generateWorld>;
  players: Map<string, PlayerState & { ws: WebSocket; lastSeq: number; lastTick?: number }>;
  items: ItemState[];
  tick: number;
}

const rooms = new Map<string, Room>();

function getOrCreateRoom(id: string): Room {
  if (!rooms.has(id)) {
    const seed = Math.floor(Math.random() * 1000000);
    const world = generateWorld(seed);
    rooms.set(id, {
      id,
      seed,
      world,
      players: new Map(),
      items: world.items.map((i) => ({ ...i, collected: false })),
      tick: 0,
    });
  }
  return rooms.get(id)!;
}

const server = createServer((req, res) => {
  if (req.url === "/healthz") {
    res.writeHead(200);
    res.end("ok");
    return;
  }
  res.writeHead(404);
  res.end();
});

const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 4096 });

wss.on("connection", (ws) => {
  let room: Room | null = null;
  let playerId = "";

  ws.on("message", (data) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      ws.close(1002, "bad json");
      return;
    }

    if (!msg || typeof msg !== "object") return;
    if (msg.type === "hello") {
      if (room || typeof msg.room !== "string" || !/^[a-zA-Z0-9_-]{1,32}$/.test(msg.room)) {
        ws.close(1008, "Invalid room");
        return;
      }
      if (msg.v !== 1) {
        ws.send(JSON.stringify({ type: "err", code: "BAD_VERSION" }));
        ws.close(1002);
        return;
      }
      if ((rooms.get(msg.room)?.players.size ?? 0) >= 4) {
        ws.close(1008, "Room full");
        return;
      }
      room = getOrCreateRoom(msg.room);
      playerId = `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      ws.send(JSON.stringify({ type: "welcome", id: playerId, seed: room.seed }));
      const spawn = room.world.spawns[room.players.size % room.world.spawns.length];
      room.players.set(playerId, {
        id: playerId,
        pos: { x: spawn.x, z: spawn.z },
        heading: 0,
        score: 0,
        ws,
        lastSeq: 0,
      });
      return;
    }

    if (msg.type === "in" && room && room.players.has(playerId)) {
      const player = room.players.get(playerId)!;
      if (!Number.isSafeInteger(msg.seq) || !Number.isFinite(msg.ax) || !Number.isFinite(msg.az)) return;
      if (msg.seq <= player.lastSeq || player.lastTick === room.tick) return;
      player.lastTick = room.tick;
      player.lastSeq = msg.seq;

      // Normalize input
      const len = Math.sqrt(msg.ax * msg.ax + msg.az * msg.az);
      if (len > 0) {
        const speed = 5; // m/s
        const dx = (msg.ax / len) * speed * (1 / SIM_HZ);
        const dz = (msg.az / len) * speed * (1 / SIM_HZ);
        const newX = player.pos.x + dx;
        const newZ = player.pos.z + dz;

        if (isWalkable(room.world, newX, newZ)) {
          player.pos.x = newX;
          player.pos.z = newZ;
          player.heading = Math.atan2(msg.ax, msg.az);
        }
      }

      // Check item pickup
      for (const item of room.items) {
        if (item.collected) continue;
        const dx = player.pos.x - item.x;
        const dz = player.pos.z - item.z;
        if (dx * dx + dz * dz < 1) {
          item.collected = true;
          player.score += 1;
        }
      }
    }
  });

  ws.on("close", () => {
    if (room && playerId) {
      room.players.delete(playerId);
      if (!room.players.size) rooms.delete(room.id);
    }
  });
});

// Simulation tick
setInterval(() => {
  for (const room of rooms.values()) {
    if (++room.tick > 120 * SIM_HZ) {
      room.tick = 0;
      for (const item of room.items) item.collected = false;
      for (const player of room.players.values()) player.score = 0;
    }
    if (room.tick % SNAP_EVERY !== 0) continue;

    const snap: Snapshot = {
      type: "snap",
      seq: room.tick,
      players: Array.from(room.players.values()).map((p) => ({
        id: p.id,
        pos: { x: Math.round(p.pos.x * 100) / 100, z: Math.round(p.pos.z * 100) / 100 },
        heading: p.heading,
        score: p.score,
      })),
      items: room.items.filter((i) => !i.collected).map((i) => ({ ...i })),
      timeLeft: Math.max(0, 120 - Math.floor(room.tick / SIM_HZ)),
    };

    const msg = JSON.stringify(snap);
    for (const player of room.players.values()) {
      if (player.ws && player.ws.readyState === 1) {
        player.ws.send(msg);
      }
    }
  }
}, 1000 / SIM_HZ);

server.listen(PORT, () => {
  console.log(`tinyworld server on :${PORT}`);
});
