export interface Difficulty {
  enemySpeed: number
  bulletSpeed: number
  aimTicks: number
  fireCooldown: number
  burst: number
  maxEnemies: number
  spawnInterval: number
  crouchChance: number
  rideChance: number
}

/** Tuning for building n (1-based). Each cleared building makes the next one harder. */
export function difficultyFor(building: number): Difficulty {
  const n = Math.max(0, building - 1)
  return {
    enemySpeed: Math.min(1.15, 0.55 + 0.08 * n),
    bulletSpeed: Math.min(3.6, 2 + 0.25 * n),
    aimTicks: Math.max(14, 38 - 4 * n),
    fireCooldown: Math.max(36, 110 - 12 * n),
    burst: Math.min(3, 1 + Math.floor(n / 2)),
    maxEnemies: Math.min(6, 2 + n),
    spawnInterval: Math.max(60, 170 - 15 * n),
    crouchChance: Math.min(0.6, 0.25 + 0.05 * n),
    rideChance: Math.min(0.8, 0.4 + 0.1 * n),
  }
}
