import * as THREE from "three";
import { generateWorld, isWalkable } from "../shared/world";
import type { ServerMessage, ClientInput } from "../shared/protocol";

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 20, 20);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Lighting
const ambient = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambient);
const dir = new THREE.DirectionalLight(0xffffff, 0.8);
dir.position.set(10, 20, 10);
scene.add(dir);

// Ground (simple plane)
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(64, 64),
  new THREE.MeshLambertMaterial({ color: 0x3a7d44 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Player marker
const playerGeo = new THREE.ConeGeometry(0.5, 1.5, 8);
const playerMat = new THREE.MeshLambertMaterial({ color: 0xff0000 });
const playerMesh = new THREE.Mesh(playerGeo, playerMat);
playerMesh.rotation.x = Math.PI / 2;
scene.add(playerMesh);

// Items
const itemGeo = new THREE.SphereGeometry(0.3, 8, 8);
const itemMat = new THREE.MeshLambertMaterial({ color: 0xffd700 });
const itemMeshes = new Map<string, THREE.Mesh>();

const solo = !import.meta.env.DEV && !import.meta.env.VITE_MULTIPLAYER;
const room = new URLSearchParams(location.search).get("room") || "default";
const ws = solo ? null : new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws");
const status = document.createElement("div");
document.getElementById("hud")!.append(status);
let seq = 0;
let playerId = "solo";
let world = generateWorld(42);
const peers = new Map<string, THREE.Mesh>();
const peerMat = new THREE.MeshLambertMaterial({ color: 0x2244ff });
function place(x: number, z: number, heading: number, score: number) {
  playerMesh.position.set(x, 0.75, z);
  playerMesh.rotation.order = "YXZ";
  playerMesh.rotation.y = heading;
  camera.position.set(x, 16, z + 12);
  camera.lookAt(x, 0, z);
  status.textContent = (solo ? "Solo" : "Room " + room) + " · Score " + score;
}

function receive(snap: ServerMessage) {
  if (snap.type === "welcome") {
    playerId = snap.id;
    world = generateWorld(snap.seed);
    return;
  }
  if (snap.type === "err") { status.textContent = snap.code; return; }
  const me = snap.players.find(p => p.id === playerId);
  if (me) place(me.pos.x, me.pos.z, me.heading, me.score);
  for (const [id, mesh] of peers) {
    if (!snap.players.some(p => p.id === id)) {
      scene.remove(mesh);
      peers.delete(id);
    }
  }
  for (const p of snap.players) {
    if (p.id === playerId) continue;
    const mesh = peers.get(p.id) ?? new THREE.Mesh(playerGeo, peerMat);
    if (!peers.has(p.id)) { peers.set(p.id, mesh); scene.add(mesh); }
    mesh.position.set(p.pos.x, 0.75, p.pos.z);
  }

  // Update items
  for (const [id, mesh] of itemMeshes) {
    if (!snap.items.find((i) => i.id === id)) {
      scene.remove(mesh);
      itemMeshes.delete(id);
    }
  }
  for (const item of snap.items) {
    if (!itemMeshes.has(item.id)) {
      const mesh = new THREE.Mesh(itemGeo, itemMat);
      mesh.position.set(item.x, 0.3, item.z);
      scene.add(mesh);
      itemMeshes.set(item.id, mesh);
    }
  }
};

let score = 0;
if (ws) {
  ws.onopen = () => ws.send(JSON.stringify({ type: "hello", v: 1, room, name: "player" }));
  ws.onmessage = event => receive(JSON.parse(event.data));
  ws.onclose = e => { status.textContent = (e.reason || "Disconnected") + " · Reload to reconnect"; };
} else {
  receive({ type:"snap", seq:0, players:[], timeLeft:120, items:world.items.map(i => ({...i, collected:false})) });
  place(0, 0, 0, 0);
}

// Input
const keys = new Set<string>();
window.addEventListener("blur", () => keys.clear());
window.addEventListener("keydown", (e) => keys.add(e.key.toLowerCase()));
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

setInterval(() => {
  let ax = 0, az = 0;
  if (keys.has("w") || keys.has("arrowup")) az -= 1;
  if (keys.has("s") || keys.has("arrowdown")) az += 1;
  if (keys.has("a") || keys.has("arrowleft")) ax -= 1;
  if (keys.has("d") || keys.has("arrowright")) ax += 1;

  if (ax !== 0 || az !== 0) {
    if (!ws) {
      const step = 5 / (30 * Math.hypot(ax, az));
      const x = playerMesh.position.x + step * ax;
      const z = playerMesh.position.z + step * az;
      if (!isWalkable(world, x, z)) return;
      for (const [id, mesh] of itemMeshes) {
        if (Math.hypot(x - mesh.position.x, z - mesh.position.z) < 1) {
          scene.remove(mesh);
          itemMeshes.delete(id);
          score++;
        }
      }
      place(x, z, Math.atan2(ax, az), score);
      if (!itemMeshes.size) status.textContent += " · All collected! Reload to play again.";
      return;
    }
    if (ws.readyState !== WebSocket.OPEN) return;
    seq++;
    ws.send(JSON.stringify({ type: "in", seq, ax, az } satisfies ClientInput));
  }
}, 1000 / 30);

// Render loop
function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
