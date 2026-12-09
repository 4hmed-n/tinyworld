/**
 * Leaderboard system for tinyworld.
 *
 * Tracks player scores across games and maintains rankings.
 * Uses in-memory storage for now - production would use a database.
 *
 * TODO: Persist leaderboard to disk/database
 * TODO: Add seasonal leaderboards
 * TODO: Support team scores
 */

export interface LeaderboardEntry {
  playerId: string;
  playerName: string;
  score: number;
  gamesPlayed: number;
  lastPlayed: number;
}

export class Leaderboard {
  private entries: Map<string, LeaderboardEntry> = new Map();

  /**
   * Update a player's score.
   */
  updateScore(playerId: string, playerName: string, score: number): void {
    const existing = this.entries.get(playerId);

    if (existing) {
      existing.score += score;
      existing.gamesPlayed += 1;
      existing.lastPlayed = Date.now();
    } else {
      this.entries.set(playerId, {
        playerId,
        playerName,
        score,
        gamesPlayed: 1,
        lastPlayed: Date.now(),
      });
    }
  }

  /**
   * Get top N players.
   */
  getTopPlayers(n: number = 10): LeaderboardEntry[] {
    return Array.from(this.entries.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, n);
  }

  /**
   * Get a specific player's rank.
   */
  getPlayerRank(playerId: string): number {
    const sorted = this.getTopPlayers(this.entries.size);
    const index = sorted.findIndex(e => e.playerId === playerId);
    return index >= 0 ? index + 1 : -1;
  }

  /**
   * Get player stats.
   */
  getPlayerStats(playerId: string): LeaderboardEntry | undefined {
    return this.entries.get(playerId);
  }

  /**
   * Reset all scores.
   */
  reset(): void {
    this.entries.clear();
  }
}

// Global leaderboard instance
export const globalLeaderboard = new Leaderboard();
