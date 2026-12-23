/**
 * Shared protocol types for tinyworld.
 */

export interface Vec2 {
  x: number;
  z: number;
}

export interface PlayerState {
  id: string;
  pos: Vec2;
  heading: number;
  score: number;
}

export interface ItemState {
  id: string;
  x: number;
  z: number;
  collected: boolean;
}

export interface Snapshot {
  type: "snap";
  seq: number;
  players: PlayerState[];
  items: ItemState[];
  timeLeft: number;
}

export interface ClientInput {
  type: "in";
  seq: number;
  ax: number;
  az: number;
}

export interface Hello {
  type: "hello";
  v: number;
  room: string;
  name: string;
}

export type ServerMessage = { type: "welcome"; id: string; seed: number } | Snapshot | { type: "err"; code: string };
export type ClientMessage = Hello | ClientInput;
