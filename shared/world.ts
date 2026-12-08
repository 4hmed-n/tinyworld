/**
 * Seeded PRNG (mulberry32) and world generation.
 */

export function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface World {
  seed: number;
  size: number;
  heightmap: Float32Array;
  items: Array<{ x: number; z: number; id: string }>;
  spawns: Array<{ x: number; z: number }>;
}

/** Generate a deterministic world from a seed. */
export function generateWorld(seed: number): World {
  const rng = mulberry32(seed);
  const size = 32;
  const heightmap = new Float32Array(size * size);

  // Simple heightmap: island shape (high in center, low at edges)
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - size / 2) / (size / 2);
      const dz = (z - size / 2) / (size / 2);
      const dist = Math.sqrt(dx * dx + dz * dz);
      const noise = rng() * 0.3;
      heightmap[z * size + x] = Math.max(0, 1 - dist) + noise;
    }
  }

  // Item spawn points (on land)
  const items = [];
  for (let i = 0; i < 20; i++) {
    const x = Math.floor(rng() * size);
    const z = Math.floor(rng() * size);
    if (heightmap[z * size + x] > 0.3) {
      items.push({
        x: (x - size / 2) * 2,
        z: (z - size / 2) * 2,
        id: `item-${i}`,
      });
    }
  }

  // Player spawn points
  const spawns = [
    { x: -10, z: 0 },
    { x: 10, z: 0 },
    { x: 0, z: -10 },
    { x: 0, z: 10 },
  ];

  return { seed, size, heightmap, items, spawns };
}

/** Check if a position is walkable (height > threshold). */
export function isWalkable(world: World, x: number, z: number): boolean {
  const gx = Math.floor((x / 2) + world.size / 2);
  const gz = Math.floor((z / 2) + world.size / 2);
  if (gx < 0 || gx >= world.size || gz < 0 || gz >= world.size) return false;
  return world.heightmap[gz * world.size + gx] > 0.3;
}
