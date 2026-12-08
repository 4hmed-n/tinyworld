import { describe, expect, it } from "vitest";
import { generateWorld, isWalkable, mulberry32 } from "../../shared/world";

describe("mulberry32", () => {
  it("produces deterministic sequence", () => {
    const rng1 = mulberry32(42);
    const rng2 = mulberry32(42);
    expect(rng1()).toBe(rng2());
    expect(rng1()).toBe(rng2());
  });

  it("different seeds produce different sequences", () => {
    const rng1 = mulberry32(42);
    const rng2 = mulberry32(43);
    expect(rng1()).not.toBe(rng2());
  });
});

describe("generateWorld", () => {
  it("produces deterministic world from seed", () => {
    const w1 = generateWorld(42);
    const w2 = generateWorld(42);
    expect(w1.seed).toBe(w2.seed);
    expect(w1.items.length).toBe(w2.items.length);
  });

  it("has items on land", () => {
    const world = generateWorld(42);
    expect(world.items.length).toBeGreaterThan(0);
  });

  it("has 4 spawn points", () => {
    const world = generateWorld(42);
    expect(world.spawns).toHaveLength(4);
  });
});

describe("isWalkable", () => {
  it("center is walkable", () => {
    const world = generateWorld(42);
    expect(isWalkable(world, 0, 0)).toBe(true);
  });

  it("far edges are not walkable", () => {
    const world = generateWorld(42);
    expect(isWalkable(world, -30, -30)).toBe(false);
  });
});
