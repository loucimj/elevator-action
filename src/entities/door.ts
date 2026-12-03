import { DOOR_H, DOOR_W } from '../core/constants'
import type { Rect } from '../core/types'
import { slabY } from '../world/geometry'
import type { DoorDef } from '../world/level'

export interface Door extends DoorDef {
  collected: boolean
  open: number // ticks left of the open animation
}

export function makeDoor(def: DoorDef): Door {
  return { ...def, collected: false, open: 0 }
}

export function doorRect(d: DoorDef): Rect {
  return { x: d.x, y: slabY(d.floor) - DOOR_H, w: DOOR_W, h: DOOR_H }
}

/** Can a body with this centre x on this floor use the door? */
export function atDoor(d: DoorDef, floor: number, cx: number): boolean {
  return d.floor === floor && cx >= d.x + 2 && cx <= d.x + DOOR_W - 2
}
