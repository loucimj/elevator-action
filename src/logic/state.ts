import type { Rng } from '../core/rng'
import type { Solid } from '../core/types'
import type { Bullet } from '../entities/bullet'
import type { Door } from '../entities/door'
import type { Car } from '../entities/elevator'
import type { Enemy } from '../entities/enemy'
import type { Light } from '../entities/light'
import type { Player } from '../entities/player'
import type { Level } from '../world/level'
import type { Difficulty } from './difficulty'
import type { SpawnState } from './spawn'

export type GameEventType =
  | 'shoot'
  | 'enemyShoot'
  | 'jump'
  | 'kick'
  | 'enemyDown'
  | 'playerDown'
  | 'crush'
  | 'item'
  | 'allItems'
  | 'door'
  | 'lamp'
  | 'ding'
  | 'clear'
  | 'locked'
  | 'extraLife'
  | 'fallWhistle'
  | 'fallThud'

export interface GameEvent {
  type: GameEventType
}

export interface Popup {
  x: number
  y: number
  text: string
  timer: number
}

export type Phase = 'play' | 'dying' | 'clear' | 'over'

export interface Game {
  baseSeed: number
  building: number
  level: Level
  staticSolids: Solid[]
  solids: Solid[]
  cars: Car[]
  doors: Door[]
  lights: Light[]
  enemies: Enemy[]
  bullets: Bullet[]
  dark: number[]
  player: Player
  score: number
  lives: number
  items: number
  itemsTotal: number
  nextExtra: number
  diff: Difficulty
  spawn: SpawnState
  rng: Rng
  tick: number
  nextEnemyId: number
  lockedCooldown: number
  events: GameEvent[]
  popups: Popup[]
  phase: Phase
  phaseTimer: number
  message: { text: string; timer: number } | null
  camY: number
  prevCamY: number
}

export const EXTRA_LIFE_EVERY = 20000

export function emit(g: Game, type: GameEventType): void {
  g.events.push({ type })
}

export function addScore(g: Game, points: number, x: number, y: number): void {
  g.score += points
  g.popups.push({ x, y, text: String(points), timer: 50 })
  if (g.score >= g.nextExtra) {
    g.lives++
    g.nextExtra += EXTRA_LIFE_EVERY
    emit(g, 'extraLife')
  }
}

export function say(g: Game, text: string, timer = 150): void {
  g.message = { text, timer }
}
