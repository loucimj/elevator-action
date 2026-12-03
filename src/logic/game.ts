import {
  CROUCH_H,
  FLOORS,
  JUMP_V,
  RAMP_SPAN,
  START_LIVES,
  STAND_H,
  VIEW_H,
  WALK_SPEED,
  WORLD_H,
} from '../core/constants'
import { clamp, lerp } from '../core/math'
import { makeRng, type Rng } from '../core/rng'
import type { Body, Solid } from '../core/types'
import {
  carSolids,
  controlCar,
  isInside,
  makeCar,
  moveCar,
  straddles,
  type Car,
} from '../entities/elevator'
import { centerX, makePlayer, setHeight, type Player } from '../entities/player'
import type { InputSnapshot } from '../input/input'
import { buildStaticSolids, floorAtFeet, isOverGap, slabY } from '../world/geometry'
import { generateLevel, type Level, type RampDef } from '../world/level'
import { difficultyFor, type Difficulty } from './difficulty'
import { moveBody } from './physics'

export type GameEventType =
  | 'shoot'
  | 'enemyShoot'
  | 'jump'
  | 'kick'
  | 'enemyDown'
  | 'playerDown'
  | 'crush'
  | 'item'
  | 'door'
  | 'lamp'
  | 'ding'
  | 'clear'
  | 'locked'
  | 'extraLife'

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
  player: Player
  score: number
  lives: number
  diff: Difficulty
  rng: Rng
  tick: number
  events: GameEvent[]
  popups: Popup[]
  phase: Phase
  phaseTimer: number
  message: { text: string; timer: number } | null
  camY: number
  prevCamY: number
}

export function newGame(baseSeed: number, building = 1, score = 0, lives = START_LIVES): Game {
  const level = generateLevel(building, baseSeed)
  const staticSolids = buildStaticSolids(level)
  const player = makePlayer(14, 0)
  const g: Game = {
    baseSeed,
    building,
    level,
    staticSolids,
    solids: staticSolids,
    cars: level.shafts.map(makeCar),
    player,
    score,
    lives,
    diff: difficultyFor(building),
    rng: makeRng(level.seed ^ 0x5eed),
    tick: 0,
    events: [],
    popups: [],
    phase: 'play',
    phaseTimer: 0,
    message: { text: `BUILDING ${building}: GET DOWN TO THE GARAGE`, timer: 180 },
    camY: 0,
    prevCamY: 0,
  }
  g.camY = cameraTarget(g)
  g.prevCamY = g.camY
  return g
}

export function emit(g: Game, type: GameEventType): void {
  g.events.push({ type })
}

export function addScore(g: Game, points: number, x: number, y: number): void {
  g.score += points
  g.popups.push({ x, y, text: String(points), timer: 50 })
}

function rebuildSolids(g: Game): void {
  const out = g.staticSolids.slice()
  for (const c of g.cars) out.push(...carSolids(c))
  g.solids = out
}

function playerActive(p: Player): boolean {
  return !p.dead && p.inDoor === null && p.ramp === null
}

export function carWithPlayerInside(g: Game): Car | null {
  if (!playerActive(g.player)) return null
  return g.cars.find((c) => isInside(g.player.body, c)) ?? null
}

/** Bodies that elevators can carry or crush this tick. */
export function carriedBodies(g: Game): Body[] {
  return playerActive(g.player) ? [g.player.body] : []
}

function updateCars(g: Game, inp: InputSnapshot): void {
  const inside = carWithPlayerInside(g)
  const bodies = carriedBodies(g)
  for (const car of g.cars) {
    const dir: -1 | 0 | 1 = inp.held.up ? -1 : inp.held.down ? 1 : 0
    controlCar(car, {
      playerDir: inside === car ? dir : null,
      enemyWish: null,
      blocked: bodies.some((b) => straddles(b, car)),
    })
    const res = moveCar(car, bodies)
    if (res.arrived && inside === car) emit(g, 'ding')
    for (const b of [...res.crushedAbove, ...res.crushedBelow]) {
      if (b === g.player.body) killPlayer(g)
    }
  }
}

export function killPlayer(g: Game): void {
  const p = g.player
  if (p.dead || p.invuln > 0 || g.phase !== 'play') return
  p.dead = true
  p.deadTimer = 0
  g.lives--
  g.phase = 'dying'
  g.phaseTimer = 110
  emit(g, 'playerDown')
}

function respawn(g: Game): void {
  const p = g.player
  p.dead = false
  p.ramp = null
  p.inDoor = null
  p.crouching = false
  setHeight(p.body, STAND_H)
  p.body.x = p.lastSafe.x
  p.body.y = p.lastSafe.y
  p.body.prevX = p.body.x
  p.body.prevY = p.body.y
  p.body.vx = 0
  p.body.vy = 0
  p.invuln = 120
  g.phase = 'play'
}

function updateRamp(g: Game, p: Player, inp: InputSnapshot): void {
  const ride = p.ramp
  if (!ride) return
  const ramp = g.level.ramps[ride.rampId] as RampDef
  const dirX = Math.sign(ramp.xBottom - ramp.xTop)
  let v = 0
  if (ramp.kind === 'escalator') {
    v = ride.auto * (1.3 / RAMP_SPAN)
  } else {
    const down = inp.held.down || (dirX > 0 ? inp.held.right : inp.held.left)
    const up = inp.held.up || (dirX > 0 ? inp.held.left : inp.held.right)
    v = ((down ? 1 : 0) - (up ? 1 : 0)) * ((WALK_SPEED * 0.85) / RAMP_SPAN)
  }
  ride.t += v
  if (v !== 0) {
    p.facing = (Math.sign(v) * dirX || p.facing) as 1 | -1
    p.anim++
  }
  const b = p.body
  const t = clamp(ride.t, 0, 1)
  const fx = lerp(ramp.xTop, ramp.xBottom, t)
  const fy = lerp(slabY(ramp.floor), slabY(ramp.floor + 1), t)
  b.x = fx - b.w / 2
  b.y = fy - b.h
  b.vx = 0
  b.vy = 0
  if (ride.t <= 0 || ride.t >= 1) {
    p.ramp = null
    b.onGround = true
    b.ground = { kind: 'slab' }
  }
}

function tryEnterRamp(g: Game, p: Player, inp: InputSnapshot): boolean {
  const cx = centerX(p.body)
  for (const r of g.level.ramps) {
    if (inp.held.down && r.floor === p.floor && Math.abs(cx - r.xTop) <= 5) {
      p.ramp = { rampId: r.id, t: 0.001, auto: 1 }
      return true
    }
    if (inp.held.up && r.floor + 1 === p.floor && Math.abs(cx - r.xBottom) <= 5) {
      p.ramp = { rampId: r.id, t: 0.999, auto: -1 }
      return true
    }
  }
  return false
}

function updatePlayer(g: Game, inp: InputSnapshot): void {
  const p = g.player
  const b = p.body
  b.prevX = b.x
  b.prevY = b.y
  if (p.dead) {
    p.deadTimer++
    return
  }
  if (p.invuln > 0) p.invuln--
  if (p.shootCooldown > 0) p.shootCooldown--
  if (p.muzzle > 0) p.muzzle--

  if (p.ramp) {
    updateRamp(g, p, inp)
    p.floor = floorAtFeet(b.y + b.h)
    return
  }

  const inside = carWithPlayerInside(g)
  if (b.onGround && !inside && !p.crouching && tryEnterRamp(g, p, inp)) {
    updateRamp(g, p, inp)
    return
  }

  const wantCrouch = inp.held.down && b.onGround && !inside
  if (wantCrouch !== p.crouching) {
    if (wantCrouch) {
      setHeight(b, CROUCH_H)
      p.crouching = true
    } else {
      setHeight(b, STAND_H)
      if (g.solids.some((s) => overlapsBody(b, s))) setHeight(b, CROUCH_H)
      else p.crouching = false
    }
  }

  const dx = (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0)
  if (dx !== 0) p.facing = dx as 1 | -1
  b.vx = p.crouching ? 0 : dx * WALK_SPEED
  if (inp.pressed.jump && b.onGround && !p.crouching) {
    b.vy = JUMP_V
    emit(g, 'jump')
  }
  const wasAir = !b.onGround
  moveBody(b, g.solids)
  if (dx !== 0 && b.onGround) p.anim++
  if (wasAir && b.onGround) p.anim = 0
  p.floor = floorAtFeet(b.y + b.h)
  if (
    b.onGround &&
    b.ground?.kind === 'slab' &&
    !isOverGap(g.level, p.floor, b.x - 6, b.x + b.w + 6)
  ) {
    p.lastSafe = { x: b.x, y: b.y + b.h - STAND_H }
  }
}

function overlapsBody(b: Body, s: Solid): boolean {
  return b.x < s.x + s.w && b.x + b.w > s.x && b.y < s.y + s.h && b.y + b.h > s.y
}

export function cameraTarget(g: Game): number {
  const b = g.player.body
  return clamp(b.y + b.h / 2 - VIEW_H * 0.45, 0, WORLD_H - VIEW_H)
}

function updateCamera(g: Game): void {
  g.prevCamY = g.camY
  const t = cameraTarget(g)
  const d = t - g.camY
  g.camY = Math.abs(d) > 160 ? t : g.camY + d * 0.12
}

function updatePopups(g: Game): void {
  for (const p of g.popups) {
    p.timer--
    p.y -= 0.4
  }
  g.popups = g.popups.filter((p) => p.timer > 0)
  if (g.message && --g.message.timer <= 0) g.message = null
}

/** Advances the world by one fixed tick. Pure logic: no DOM, no audio, no drawing. */
export function stepGame(g: Game, inp: InputSnapshot): void {
  g.events = []
  if (g.phase === 'clear' || g.phase === 'over') return
  g.tick++
  updatePopups(g)
  if (g.phase === 'dying') {
    g.player.body.prevX = g.player.body.x
    g.player.body.prevY = g.player.body.y
    g.player.deadTimer++
    g.prevCamY = g.camY
    if (--g.phaseTimer <= 0) {
      if (g.lives <= 0) g.phase = 'over'
      else respawn(g)
    }
    return
  }
  updateCars(g, inp)
  rebuildSolids(g)
  updatePlayer(g, inp)
  updateCamera(g)
}

export function itemsLeft(): number {
  return 0
}

export { FLOORS }
