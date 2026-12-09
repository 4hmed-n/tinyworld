// time reversal mechanic for tinyworld
// lets players rewind their movement
// kinda like braid but simpler (and jankier)

import type { PlayerState } from './protocol';

export interface TimeRewindState {
  history: Array<{
    pos: { x: number; z: number };
    heading: number;
    score: number;
    timestamp: number;
  }>;
  maxHistory: number;
  isRewinding: boolean;
}

export function createRewindState(maxHistory: number = 100): TimeRewindState {
  return {
    history: [],
    maxHistory,
    isRewinding: false,
  };
}

/**
 * Record player state for potential rewind.
 */
export function recordState(
  rewindState: TimeRewindState,
  player: PlayerState
): void {
  if (rewindState.isRewinding) return;

  rewindState.history.push({
    pos: { ...player.pos },
    heading: player.heading,
    score: player.score,
    timestamp: Date.now(),
  });

  // trim history if too long
  if (rewindState.history.length > rewindState.maxHistory) {
    rewindState.history.shift();
  }
}

/**
 * Rewind player to previous state.
 */
export function rewindPlayer(
  rewindState: TimeRewindState,
  player: PlayerState,
  steps: number = 10
): PlayerState {
  if (rewindState.history.length === 0) {
    return player; // nothing to rewind to
  }

  rewindState.isRewinding = true;

  // go back N steps
  const targetIndex = Math.max(0, rewindState.history.length - steps);
  const targetState = rewindState.history[targetIndex];

  // trim history to target
  rewindState.history = rewindState.history.slice(0, targetIndex);

  rewindState.isRewinding = false;

  return {
    ...player,
    pos: targetState.pos,
    heading: targetState.heading,
    score: targetState.score,
  };
}

/**
 * Check if player can rewind.
 */
export function canRewind(rewindState: TimeRewindState): boolean {
  return rewindState.history.length > 0;
}

/**
 * Clear rewind history.
 */
export function clearRewindHistory(rewindState: TimeRewindState): void {
  rewindState.history = [];
}
