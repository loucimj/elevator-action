import { describe, expect, it } from 'vitest'
import { CAR_W, DOOR_W, FLOORS } from '../src/core/constants'
import { carTopAt, floorAtFeet, slabGaps, slabY } from '../src/world/geometry'
import { floorsConnected, generateLevel, markedDoorCount } from '../src/world/level'

describe('level generation', () => {
  it('is reproducible from a seed', () => {
    expect(generateLevel(1, 1234)).toEqual(generateLevel(1, 1234))
    expect(generateLevel(1, 1234)).not.toEqual(generateLevel(1, 4321))
    expect(generateLevel(2, 1234)).not.toEqual(generateLevel(1, 1234))
  })

  it('connects every floor to the next one for many seeds', () => {
    for (let seed = 0; seed < 200; seed++) {
      const level = generateLevel(1 + (seed % 5), seed)
      for (let f = 0; f < FLOORS; f++) expect(floorsConnected(level, f)).toBe(true)
    }
  })

  it('places the requested number of marked doors on interior floors', () => {
    for (let seed = 0; seed < 50; seed++) {
      for (const building of [1, 3, 6]) {
        const level = generateLevel(building, seed)
        const marked = level.doors.filter((d) => d.marked)
        expect(marked).toHaveLength(markedDoorCount(building))
        for (const d of marked) {
          expect(d.floor).toBeGreaterThan(0)
          expect(d.floor).toBeLessThan(FLOORS)
        }
      }
    }
  })

  it('never puts a door over a shaft column or overlapping another door', () => {
    for (let seed = 0; seed < 50; seed++) {
      const level = generateLevel(1, seed)
      for (const d of level.doors) {
        for (const s of level.shafts) {
          if (d.floor < s.a || d.floor > s.b) continue
          expect(d.x + DOOR_W <= s.x || d.x >= s.x + CAR_W).toBe(true)
        }
        for (const o of level.doors) {
          if (o === d || o.floor !== d.floor) continue
          expect(d.x + DOOR_W <= o.x || d.x >= o.x + DOOR_W).toBe(true)
        }
      }
    }
  })

  it('cuts slab gaps only inside each shaft range', () => {
    const level = generateLevel(1, 99)
    for (const s of level.shafts) {
      expect(slabGaps(level, s.b).some((g) => g.x0 === s.x)).toBe(false)
      if (s.b > s.a) expect(slabGaps(level, s.a).some((g) => g.x0 === s.x)).toBe(true)
    }
  })
})

describe('geometry', () => {
  it('maps feet heights to floors', () => {
    expect(floorAtFeet(slabY(0))).toBe(0)
    expect(floorAtFeet(slabY(7))).toBe(7)
    expect(floorAtFeet(slabY(7) - 10)).toBe(7)
    expect(floorAtFeet(slabY(6) + 5)).toBe(7)
  })

  it('stacks car stops one floor apart', () => {
    expect(carTopAt(5) - carTopAt(4)).toBe(slabY(5) - slabY(4))
  })
})
