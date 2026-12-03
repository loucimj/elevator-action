import { describe, expect, it } from 'vitest'
import { emptySnapshot, type Action, type InputSnapshot } from '../src/input/input'
import { newGame, stepGame } from '../src/logic/game'

function hold(...actions: Action[]): InputSnapshot {
  const s = emptySnapshot()
  for (const a of actions) s.held[a] = true
  return s
}

describe('riding the roof elevator', () => {
  it('keeps the roof car parked while the agent is on the roof', () => {
    const g = newGame(0x7d0e)
    const car = g.cars.find((c) => c.a === 0)
    for (let i = 0; i < 600; i++) stepGame(g, emptySnapshot())
    expect(car?.floor).toBe(0)
    expect(car?.target).toBeNull()
  })

  it('takes the agent down when they stand inside and hold down', () => {
    const g = newGame(0x7d0e)
    const car = g.cars.find((c) => c.a === 0)
    if (!car) throw new Error('no roof car')
    for (let i = 0; i < 30; i++) stepGame(g, emptySnapshot())
    const b = g.player.body
    let guard = 0
    while (b.x + b.w / 2 < car.x + car.w / 2 && guard++ < 400) stepGame(g, hold('right'))
    expect(guard).toBeLessThan(400)
    for (let i = 0; i < 5; i++) stepGame(g, emptySnapshot())
    expect(b.ground).toEqual({ kind: 'car', id: car.id, part: 'floor' })
    for (let i = 0; i < 120; i++) stepGame(g, hold('down'))
    expect(g.player.floor).toBeGreaterThan(0)
    expect(g.player.dead).toBe(false)
    expect(car.floor + (car.target === null ? 0 : 1)).toBeGreaterThan(0)
  })
})
