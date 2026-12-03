import { describe, expect, it } from 'vitest'
import { FALL_DEATH_HEIGHT, FLOOR_H, STAND_H } from '../src/core/constants'
import { emptySnapshot, type Action, type InputSnapshot } from '../src/input/input'
import { isLethalFall } from '../src/entities/player'
import { newGame, stepGame, type Game } from '../src/logic/game'
import { carTopAt, slabGaps, slabY } from '../src/world/geometry'

function hold(...actions: Action[]): InputSnapshot {
  const s = emptySnapshot()
  for (const a of actions) s.held[a] = true
  return s
}

/** A quiet game: no wardens, so only the fall can hurt the agent. */
function quietGame(seed = 0x7d0e): Game {
  const g = newGame(seed)
  g.spawn.timer = 1e9
  return g
}

function dropFrom(g: Game, x: number, feetY: number): void {
  const b = g.player.body
  b.x = x
  b.y = feetY - b.h
  b.prevX = b.x
  b.prevY = b.y
  b.vx = 0
  b.vy = 0
  b.onGround = false
  b.ground = null
}

function settle(g: Game, ticks = 240): void {
  for (let i = 0; i < ticks && g.phase === 'play'; i++) stepGame(g, emptySnapshot())
}

/** A shaft spanning at least `floors` floors whose car is parked at its bottom stop. */
function deepShaft(g: Game, floors: number) {
  const car = g.cars.find((c) => c.b - c.a >= floors && c.a > 0)
  if (!car) throw new Error('no deep shaft in this layout')
  car.y = carTopAt(car.b)
  car.prevY = car.y
  car.floor = car.b
  car.target = null
  car.dwell = 1e9
  return car
}

describe('fall damage', () => {
  it('uses a threshold between one and two floors', () => {
    expect(FALL_DEATH_HEIGHT).toBeGreaterThan(FLOOR_H + 27) // one floor, even after a jump
    expect(FALL_DEATH_HEIGHT).toBeLessThan(2 * FLOOR_H)
    expect(isLethalFall(0, FLOOR_H)).toBe(false)
    expect(isLethalFall(0, 2 * FLOOR_H)).toBe(true)
  })

  it('survives a short drop onto a floor', () => {
    const g = quietGame()
    const f = 5
    let x = 20
    while (slabGaps(g.level, f).some((gp) => x + 16 > gp.x0 && x - 8 < gp.x1)) x += 4
    // the tallest drop that fits inside one room
    dropFrom(g, x, slabY(f) - 22)
    settle(g, 60)
    expect(g.player.dead).toBe(false)
    expect(g.lives).toBe(3)
    expect(g.player.body.onGround).toBe(true)
  })

  it('survives dropping one floor down a shaft onto a car roof', () => {
    const g = quietGame()
    const car = deepShaft(g, 2)
    // agent at the top landing; car two stops lower, so its roof is one floor down
    const top = car.b - 2
    dropFrom(g, car.x + 8, slabY(top))
    settle(g, 120)
    expect(g.player.dead).toBe(false)
    expect(g.player.body.ground).toEqual({ kind: 'car', id: car.id, part: 'roof' })
  })

  it('loses a life on a long drop down a shaft', () => {
    const g = quietGame()
    const car = deepShaft(g, 3)
    dropFrom(g, car.x + 8, slabY(car.a))
    expect(car.b - 1 - car.a).toBeGreaterThanOrEqual(2)
    settle(g, 240)
    expect(g.player.dead).toBe(true)
    expect(g.lives).toBe(2)
  })

  it('respawns normally after a fatal fall', () => {
    const g = quietGame()
    const car = deepShaft(g, 3)
    dropFrom(g, car.x + 8, slabY(car.a))
    settle(g, 240)
    for (let i = 0; i < 200; i++) stepGame(g, emptySnapshot())
    expect(g.phase).toBe('play')
    expect(g.player.dead).toBe(false)
  })

  it('treats riding a descending car as safe, inside or on the roof', () => {
    const g = quietGame()
    const car = g.cars.find((c) => c.a === 0)
    if (!car) throw new Error('no roof car')
    for (let i = 0; i < 30; i++) stepGame(g, emptySnapshot())
    const b = g.player.body
    let guard = 0
    while (b.x + b.w / 2 < car.x + car.w / 2 && guard++ < 400) stepGame(g, hold('right'))
    for (let i = 0; i < 5; i++) stepGame(g, emptySnapshot())
    const lastStop = car.b
    for (let i = 0; i < 1200 && car.floor < lastStop; i++) stepGame(g, hold('down'))
    expect(car.floor).toBe(lastStop)
    expect(lastStop * FLOOR_H).toBeGreaterThan(FALL_DEATH_HEIGHT)
    expect(g.player.dead).toBe(false)
    expect(g.lives).toBe(3)
  })

  it('keeps the roof start safe', () => {
    const g = quietGame()
    settle(g, 120)
    expect(g.player.dead).toBe(false)
    expect(g.player.body.y + STAND_H).toBe(slabY(0))
  })
})
