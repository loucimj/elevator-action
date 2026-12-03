import type { Rect } from '../core/types'

export interface Bullet extends Rect {
  vx: number
  prevX: number
  owner: 'player' | 'enemy'
  life: number
}

export function makeBullet(owner: Bullet['owner'], x: number, y: number, vx: number): Bullet {
  return { x, y, w: 4, h: 2, vx, prevX: x, owner, life: 90 }
}
