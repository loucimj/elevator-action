import type { Rect } from '../core/types'
import { roomTop } from '../world/geometry'
import type { LightDef } from '../world/level'

export interface Light extends LightDef {
  broken: boolean
  fallY: number | null // y of a falling fixture, null when hanging or gone
  fallV: number
}

export function makeLight(def: LightDef): Light {
  return { ...def, broken: false, fallY: null, fallV: 0 }
}

/** Hit box of the hanging fixture. */
export function lightRect(l: LightDef): Rect {
  return { x: l.x, y: roomTop(l.floor) + 2, w: 10, h: 7 }
}
