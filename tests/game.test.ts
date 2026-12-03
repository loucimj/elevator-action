import { describe, expect, it } from 'vitest'
import { makeRng, next } from '../src/core/rng'
import { emptySnapshot, type Action, type InputSnapshot } from '../src/input/input'
import { newGame, stepGame } from '../src/logic/game'
import { slabY } from '../src/world/geometry'

function press(...actions: Action[]): InputSnapshot {
  const s = emptySnapshot()
  for (const a of actions) {
    s.held[a] = true
    s.pressed[a] = true
  }
  return s
}

describe('game step', () => {
  it('starts the agent on the roof with three lives and all files outstanding', () => {
    const g = newGame(7)
    expect(g.player.floor).toBe(0)
    expect(g.lives).toBe(3)
    expect(g.items).toBe(0)
    expect(g.itemsTotal).toBeGreaterThan(0)
  })

  it('lets the agent settle on the roof without falling', () => {
    const g = newGame(7)
    for (let i = 0; i < 60; i++) stepGame(g, emptySnapshot())
    expect(g.player.body.y + g.player.body.h).toBe(slabY(0))
    expect(g.player.body.onGround).toBe(true)
  })

  it('survives a long random input fuzz without throwing', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const g = newGame(seed * 101, 1 + (seed % 3))
      const rng = makeRng(seed)
      const actions: Action[] = ['left', 'right', 'up', 'down', 'jump', 'shoot']
      let held: Action[] = []
      for (let t = 0; t < 6000; t++) {
        if (t % 20 === 0) held = actions.filter(() => next(rng) < 0.3)
        stepGame(g, press(...held))
        if (g.phase === 'over' || g.phase === 'clear') break
        expect(Number.isFinite(g.player.body.x)).toBe(true)
        expect(Number.isFinite(g.player.body.y)).toBe(true)
      }
      expect(g.lives).toBeGreaterThanOrEqual(0)
    }
  })

  it('is deterministic for the same seed and inputs', () => {
    const run = () => {
      const g = newGame(55)
      const rng = makeRng(9)
      for (let t = 0; t < 1500; t++) {
        const r = next(rng)
        stepGame(g, press(r < 0.5 ? 'right' : 'left', ...(r > 0.8 ? (['shoot'] as Action[]) : [])))
      }
      return [g.player.body.x, g.player.body.y, g.score, g.enemies.length]
    }
    expect(run()).toEqual(run())
  })

  it('collects a file when the agent presses up at a marked door', () => {
    const g = newGame(3)
    const door = g.doors.find((d) => d.marked)
    if (!door) throw new Error('no marked door')
    const b = g.player.body
    b.x = door.x + 3
    b.y = slabY(door.floor) - b.h
    b.onGround = true
    b.ground = { kind: 'slab' }
    g.player.floor = door.floor
    stepGame(g, press('up'))
    expect(g.items).toBe(1)
    expect(door.collected).toBe(true)
    expect(g.score).toBeGreaterThanOrEqual(500)
  })

  it('keeps the garage exit locked until every file is collected', () => {
    const g = newGame(3)
    const b = g.player.body
    const place = () => {
      b.x = 230
      b.y = slabY(30) - b.h
      b.onGround = true
      b.ground = { kind: 'slab' }
      g.player.floor = 30
    }
    place()
    stepGame(g, emptySnapshot())
    expect(g.phase).toBe('play')
    g.items = g.itemsTotal
    place()
    stepGame(g, emptySnapshot())
    expect(g.phase).toBe('clear')
  })
})
