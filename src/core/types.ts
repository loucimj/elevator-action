export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export type Facing = 1 | -1

export type GroundRef = { kind: 'slab' } | { kind: 'car'; id: number; part: 'floor' | 'roof' }

export interface Body extends Rect {
  vx: number
  vy: number
  prevX: number
  prevY: number
  onGround: boolean
  ground: GroundRef | null
}

export interface Solid extends Rect {
  carId?: number
  part?: 'floor' | 'roof' | 'wall' | 'ceil'
}

export function makeBody(x: number, y: number, w: number, h: number): Body {
  return { x, y, w, h, vx: 0, vy: 0, prevX: x, prevY: y, onGround: false, ground: null }
}
