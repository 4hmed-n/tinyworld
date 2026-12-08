import * as THREE from "three";
import type { Snapshot, ClientInput } from "../shared/protocol";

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

// WebSocket
const ws = new WebSocket(`ws://${location.host}/ws`);
let seq = 0;
const input: { ax: number; az: number } = { ax: 0, az: 0 };

ws.onopen = () => {
  ws.send(JSON.stringify({ type: "hello", v: 1, room: "default", name: "player" }));
};

ws.onmessage = (event) => {
  const snap: Snapshot = JSON.parse(event.data);

  // Update player
  const me = snap.players.find((p) => p.id === ws.url); // Simplified
  if (me) {
    playerMesh.position.set(me.pos.x, 0.75, me.pos.z);
    playerMesh.rotation.y = me.heading;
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

// Input
const keys = new Set<string>();
window.addEventListener("keydown", (e) => keys.add(e.key.toLowerCase()));
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

setInterval(() => {
  let ax = 0, az = 0;
  if (keys.has("w") || keys.has("arrowup")) az -= 1;
  if (keys.has("s") || keys.has("arrowdown")) az += 1;
  if (keys.has("a") || keys.has("arrowleft")) ax -= 1;
  if (keys.has("d") || keys.has("arrowright")) ax += 1;

  if (ax !== 0 || az !== 0) {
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
