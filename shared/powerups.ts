/**
 * Power-up system for tinyworld.
 *
 * Adds collectible power-ups that give players temporary abilities.
 *
 * Power-ups:
 * - speed: Move 2x faster for 5 seconds
 * - shield: Immune to item theft for 10 seconds
 * - magnet: Auto-collect nearby items for 8 seconds
 *
 * TODO: Add visual effects for active power-ups
 * TODO: Balance power-up spawn rates
 * TODO: Add more power-up types
 */

export type PowerUpType = 'speed' | 'shield' | 'magnet';

export interface PowerUp {
  id: string;
  type: PowerUpType;
  x: number;
  z: number;
  collected: boolean;
}

export interface ActivePowerUp {
  type: PowerUpType;
  expiresAt: number;  // Timestamp when effect ends
}

export const POWERUP_DURATION: Record<PowerUpType, number> = {
  speed: 5000,   // 5 seconds
  shield: 10000, // 10 seconds
  magnet: 8000,  // 8 seconds
};

export const POWERUP_SPEED_MULTIPLIER: Record<PowerUpType, number> = {
  speed: 2.0,
  shield: 1.0,
  magnet: 1.0,
};

/**
 * Create a new power-up at a random position.
 */
export function createPowerUp(id: string, type: PowerUpType, x: number, z: number): PowerUp {
  return { id, type, x, z, collected: false };
}

/**
 * Check if a player has an active power-up.
 */
export function hasActivePowerUp(active: ActivePowerUp[], type: PowerUpType, now: number): boolean {
  return active.some(p => p.type === type && p.expiresAt > now);
}

/**
 * Get the speed multiplier for a player based on active power-ups.
 */
export function getSpeedMultiplier(active: ActivePowerUp[], now: number): number {
  let multiplier = 1.0;
  for (const powerUp of active) {
    if (powerUp.expiresAt > now && powerUp.type === 'speed') {
      multiplier *= POWERUP_SPEED_MULTIPLIER[powerUp.type];
    }
  }
  return multiplier;
}

/**
 * Clean up expired power-ups.
 */
export function cleanupExpiredPowerUps(active: ActivePowerUp[], now: number): ActivePowerUp[] {
  return active.filter(p => p.expiresAt > now);
}
