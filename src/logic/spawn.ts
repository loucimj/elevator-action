import { int, type Rng } from '../core/rng'
import type { DoorDef } from '../world/level'
import type { Difficulty } from './difficulty'

export interface SpawnState {
  timer: number
}

export interface SpawnContext {
  doors: readonly (DoorDef & { open: number })[]
  playerFloor: number
  playerX: number
  aliveEnemies: number
  difficulty: Difficulty
}

export const SPAWN_FLOOR_ABOVE = 1
export const SPAWN_FLOOR_BELOW = 2
export const SPAWN_MIN_DIST = 40

/** Doors allowed to release an enemy right now. Marked doors never spawn enemies. */
export function spawnCandidates(ctx: SpawnContext): (DoorDef & { open: number })[] {
  return ctx.doors.filter((d) => {
    if (d.marked) return false
    if (d.open > 0) return false
    if (d.floor < ctx.playerFloor - SPAWN_FLOOR_ABOVE) return false
    if (d.floor > ctx.playerFloor + SPAWN_FLOOR_BELOW) return false
    if (d.floor === ctx.playerFloor && Math.abs(d.x + 7 - ctx.playerX) < SPAWN_MIN_DIST)
      return false
    return true
  })
}

/**
 * Advances the spawn timer and returns the door that should release an enemy
 * this tick, or null. Deterministic for a given RNG state.
 */
export function stepSpawner(state: SpawnState, ctx: SpawnContext, rng: Rng): DoorDef | null {
  if (state.timer > 0) {
    state.timer--
    return null
  }
  if (ctx.aliveEnemies >= ctx.difficulty.maxEnemies) return null
  const candidates = spawnCandidates(ctx)
  if (candidates.length === 0) return null
  // prefer the player's own floor half of the time so fights find the player
  const same = candidates.filter((d) => d.floor === ctx.playerFloor)
  const pool = same.length > 0 && int(rng, 0, 1) === 0 ? same : candidates
  const door = pool[int(rng, 0, pool.length - 1)] ?? null
  const jitter = Math.floor(ctx.difficulty.spawnInterval / 3)
  state.timer = ctx.difficulty.spawnInterval + int(rng, -jitter, jitter)
  return door
}
