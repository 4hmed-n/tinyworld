/**
 * tinyworld server: WebSocket + HTTP.
 */

import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "http";
import { generateWorld, isWalkable, mulberry32 } from "../shared/world.js";
import type { ClientMessage, PlayerState, ItemState, Snapshot } from "../shared/protocol.js";

const PORT = Number(process.env.PORT) || 3000;
const SIM_HZ = 30;
const SNAP_EVERY = 2;

interface Room {
  id: string;
  seed: number;
  world: ReturnType<typeof generateWorld>;
  players: Map<string, PlayerState & { ws: WebSocket; lastSeq: number }>;
  items: ItemState[];
  tick: number;
}

const rooms = new Map<string, Room>();

function getOrCreateRoom(id: string): Room {
  if (!rooms.has(id)) {
    const seed = Math.floor(Math.random() * 1000000);
    rooms.set(id, {
      id,
      seed,
      world: generateWorld(seed),
      players: new Map(),
      items: generateWorld(seed).items.map((i) => ({ ...i, collected: false })),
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

const wss = new WebSocketServer({ server });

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

    if (msg.type === "hello") {
      if (msg.v !== 1) {
        ws.send(JSON.stringify({ type: "err", code: "BAD_VERSION" }));
        ws.close(1002);
        return;
      }
      room = getOrCreateRoom(msg.room);
      playerId = `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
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
      if (msg.seq <= player.lastSeq) return;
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
    }
  });
});

// Simulation tick
setInterval(() => {
  for (const room of rooms.values()) {
    room.tick++;
    if (room.tick % SNAP_EVERY !== 0) continue;

    // Add bot if room is empty
    if (room.players.size === 0) {
      const spawn = room.world.spawns[0];
      room.players.set("bot", {
        id: "bot",
        pos: { x: spawn.x, z: spawn.z },
        heading: 0,
        score: 0,
        ws: null as any,
        lastSeq: 0,
      });
    }

    // Move bot randomly
    const bot = room.players.get("bot");
    if (bot) {
      const dx = (Math.random() - 0.5) * 2;
      const dz = (Math.random() - 0.5) * 2;
      const newX = bot.pos.x + dx;
      const newZ = bot.pos.z + dz;
      if (isWalkable(room.world, newX, newZ)) {
        bot.pos.x = newX;
        bot.pos.z = newZ;
        bot.heading = Math.atan2(dx, dz);
      }

      // Bot collects items
      for (const item of room.items) {
        if (item.collected) continue;
        const idx = bot.pos.x - item.x;
        const idz = bot.pos.z - item.z;
        if (idx * idx + idz * idz < 1) {
          item.collected = true;
          bot.score += 1;
        }
      }
    }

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
      timeLeft: 120,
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
