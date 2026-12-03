import { describe, expect, it } from 'vitest'
import { makeRng } from '../src/core/rng'
import { difficultyFor } from '../src/logic/difficulty'
import {
  SPAWN_FLOOR_ABOVE,
  SPAWN_FLOOR_BELOW,
  SPAWN_MIN_DIST,
  spawnCandidates,
  stepSpawner,
  type SpawnContext,
} from '../src/logic/spawn'

const diff = difficultyFor(1)

function door(id: number, floor: number, x: number, marked = false) {
  return { id, floor, x, marked, open: 0 }
}

function ctx(over: Partial<SpawnContext> = {}): SpawnContext {
  return {
    doors: [
      door(0, 5, 20),
      door(1, 5, 200),
      door(2, 6, 100),
      door(3, 12, 100),
      door(4, 5, 150, true),
    ],
    playerFloor: 5,
    playerX: 30,
    aliveEnemies: 0,
    difficulty: diff,
    ...over,
  }
}

describe('spawnCandidates', () => {
  it('never uses marked doors', () => {
    expect(spawnCandidates(ctx()).some((d) => d.marked)).toBe(false)
  })

  it('only uses doors near the player floor', () => {
    const c = spawnCandidates(ctx())
    for (const d of c) {
      expect(d.floor).toBeGreaterThanOrEqual(5 - SPAWN_FLOOR_ABOVE)
      expect(d.floor).toBeLessThanOrEqual(5 + SPAWN_FLOOR_BELOW)
    }
    expect(c.map((d) => d.id)).not.toContain(3)
  })

  it('skips doors right next to the player', () => {
    const c = spawnCandidates(ctx())
    expect(c.map((d) => d.id)).not.toContain(0)
    for (const d of c.filter((x) => x.floor === 5)) {
      expect(Math.abs(d.x + 7 - 30)).toBeGreaterThanOrEqual(SPAWN_MIN_DIST)
    }
  })

  it('skips doors that are already open', () => {
    const doors = [{ ...door(1, 5, 200), open: 10 }]
    expect(spawnCandidates(ctx({ doors }))).toHaveLength(0)
  })
})

describe('stepSpawner', () => {
  it('waits for the timer before spawning', () => {
    const state = { timer: 3 }
    const rng = makeRng(1)
    expect(stepSpawner(state, ctx(), rng)).toBeNull()
    expect(stepSpawner(state, ctx(), rng)).toBeNull()
    expect(stepSpawner(state, ctx(), rng)).toBeNull()
    expect(stepSpawner(state, ctx(), rng)).not.toBeNull()
  })

  it('resets the timer to around the difficulty interval after a spawn', () => {
    const state = { timer: 0 }
    stepSpawner(state, ctx(), makeRng(2))
    const jitter = Math.floor(diff.spawnInterval / 3)
    expect(state.timer).toBeGreaterThanOrEqual(diff.spawnInterval - jitter)
    expect(state.timer).toBeLessThanOrEqual(diff.spawnInterval + jitter)
  })

  it('respects the enemy cap', () => {
    const state = { timer: 0 }
    expect(stepSpawner(state, ctx({ aliveEnemies: diff.maxEnemies }), makeRng(3))).toBeNull()
    expect(state.timer).toBe(0)
  })

  it('returns null when no door qualifies', () => {
    expect(stepSpawner({ timer: 0 }, ctx({ playerFloor: 25 }), makeRng(4))).toBeNull()
  })

  it('is deterministic for the same seed', () => {
    const run = (seed: number) => {
      const rng = makeRng(seed)
      const state = { timer: 0 }
      const ids: number[] = []
      for (let i = 0; i < 2000; i++) {
        const d = stepSpawner(state, ctx(), rng)
        if (d) ids.push(d.id)
      }
      return ids
    }
    expect(run(42)).toEqual(run(42))
    expect(run(42).length).toBeGreaterThan(5)
  })

  it('allows more enemies and faster spawns in later buildings', () => {
    const d1 = difficultyFor(1)
    const d4 = difficultyFor(4)
    expect(d4.maxEnemies).toBeGreaterThan(d1.maxEnemies)
    expect(d4.spawnInterval).toBeLessThan(d1.spawnInterval)
    expect(d4.enemySpeed).toBeGreaterThan(d1.enemySpeed)
    expect(d4.burst).toBeGreaterThan(d1.burst)
  })
})
