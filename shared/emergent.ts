// emergent gameplay mechanics for tinyworld
// simple rules that create interesting behaviors

export interface EmergentRule {
  id: string;
  name: string;
  description: string;
  check: (state: GameState) => boolean;
  apply: (state: GameState) => GameState;
}

export interface GameState {
  players: Array<{
    id: string;
    pos: { x: number; z: number };
    score: number;
    inventory: string[];
  }>;
  items: Array<{ id: string; pos: { x: number; z: number }; type: string }>;
  tick: number;
}

// rule: if two players are close, they can trade items
const tradingRule: EmergentRule = {
  id: 'trading',
  name: 'Player Trading',
  description: 'Players within 2 units can exchange items',
  check: (state) => {
    for (let i = 0; i < state.players.length; i++) {
      for (let j = i + 1; j < state.players.length; j++) {
        const p1 = state.players[i];
        const p2 = state.players[j];
        const dist = Math.sqrt(
          Math.pow(p1.pos.x - p2.pos.x, 2) +
          Math.pow(p1.pos.z - p2.pos.z, 2)
        );
        if (dist < 2 && p1.inventory.length > 0 && p2.inventory.length > 0) {
          return true;
        }
      }
    }
    return false;
  },
  apply: (state) => {
    // simple trade: swap first items
    for (let i = 0; i < state.players.length; i++) {
      for (let j = i + 1; j < state.players.length; j++) {
        const p1 = state.players[i];
        const p2 = state.players[j];
        const dist = Math.sqrt(
          Math.pow(p1.pos.x - p2.pos.x, 2) +
          Math.pow(p1.pos.z - p2.pos.z, 2)
        );

        if (dist < 2 && p1.inventory.length > 0 && p2.inventory.length > 0) {
          // swap
          const temp = p1.inventory[0];
          p1.inventory[0] = p2.inventory[0];
          p2.inventory[0] = temp;
        }
      }
    }
    return state;
  },
};

// rule: items near each other merge into clusters
const clusteringRule: EmergentRule = {
  id: 'clustering',
  name: 'Item Clustering',
  description: 'Items close together form valuable clusters',
  check: (state) => {
    for (let i = 0; i < state.items.length; i++) {
      for (let j = i + 1; j < state.items.length; j++) {
        const i1 = state.items[i];
        const i2 = state.items[j];
        const dist = Math.sqrt(
          Math.pow(i1.pos.x - i2.pos.x, 2) +
          Math.pow(i1.pos.z - i2.pos.z, 2)
        );
        if (dist < 1) return true;
      }
    }
    return false;
  },
  apply: (state) => {
    // mark clustered items as bonus (2x points)
    const clustered = new Set<string>();

    for (let i = 0; i < state.items.length; i++) {
      for (let j = i + 1; j < state.items.length; j++) {
        const i1 = state.items[i];
        const i2 = state.items[j];
        const dist = Math.sqrt(
          Math.pow(i1.pos.x - i2.pos.x, 2) +
          Math.pow(i1.pos.z - i2.pos.z, 2)
        );

        if (dist < 1) {
          clustered.add(i1.id);
          clustered.add(i2.id);
        }
      }
    }

    // add bonus property (would need to extend item type)
    return state;
  },
};

export const EMERGENT_RULES: EmergentRule[] = [tradingRule, clusteringRule];

/**
 * Apply all emergent rules to game state.
 */
export function applyEmergentRules(state: GameState): GameState {
  let newState = { ...state };

  for (const rule of EMERGENT_RULES) {
    if (rule.check(newState)) {
      newState = rule.apply(newState);
    }
  }

  return newState;
}
