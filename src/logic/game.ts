import {
  CROUCH_H,
  DARK_TICKS,
  EXIT_X,
  FLOORS,
  JUMP_V,
  MAX_PLAYER_BULLETS,
  PLAYER_BULLET_SPEED,
  PLAYER_SHOT_COOLDOWN,
  RAMP_SPAN,
  RESPAWN_INVULN,
  START_LIVES,
  STAND_H,
  VIEW_H,
  WALK_SPEED,
  WALL_L,
  WALL_R,
  WORLD_H,
} from '../core/constants'
import { clamp, lerp } from '../core/math'
import { makeRng } from '../core/rng'
import type { Body } from '../core/types'
import { makeBullet } from '../entities/bullet'
import { atDoor, makeDoor } from '../entities/door'
import {
  carSolids,
  controlCar,
  isInside,
  makeCar,
  moveCar,
  straddles,
  type Car,
} from '../entities/elevator'
import { isAlive, makeEnemy, type Enemy } from '../entities/enemy'
import { lightRect, makeLight, type Light } from '../entities/light'
import { centerX, isLethalFall, makePlayer, setHeight, type Player } from '../entities/player'
import type { InputSnapshot } from '../input/input'
import { buildStaticSolids, floorAtFeet, isOverGap, slabY } from '../world/geometry'
import { generateLevel, type RampDef } from '../world/level'
import { updateEnemy } from './ai'
import { overlaps } from './collision'
import { difficultyFor } from './difficulty'
import { moveBody } from './physics'
import { stepSpawner } from './spawn'
import { EXTRA_LIFE_EVERY, addScore, emit, say, type Game } from './state'

export type { Game, GameEvent, GameEventType, Phase, Popup } from './state'

export const POINTS = {
  shot: 100,
  kick: 150,
  crush: 300,
  lamp: 300,
  light: 50,
  file: 500,
}

export function newGame(
  baseSeed: number,
  building = 1,
  score = 0,
  lives = START_LIVES,
  startFloor = 0,
): Game {
  const level = generateLevel(building, baseSeed)
  const staticSolids = buildStaticSolids(level)
  const doors = level.doors.map(makeDoor)
  const g: Game = {
    baseSeed,
    building,
    level,
    staticSolids,
    solids: staticSolids,
    cars: level.shafts.map(makeCar),
    doors,
    lights: level.lights.map(makeLight),
    enemies: [],
    bullets: [],
    dark: Array.from({ length: FLOORS + 1 }, () => 0),
    player: makePlayer(14, startFloor),
    score,
    lives,
    items: 0,
    itemsTotal: doors.filter((d) => d.marked).length,
    nextExtra: (Math.floor(score / EXTRA_LIFE_EVERY) + 1) * EXTRA_LIFE_EVERY,
    diff: difficultyFor(building),
    spawn: { timer: 150 },
    rng: makeRng(level.seed ^ 0x5eed),
    tick: 0,
    nextEnemyId: 1,
    lockedCooldown: 0,
    events: [],
    popups: [],
    phase: 'play',
    phaseTimer: 0,
    message: null,
    camY: 0,
    prevCamY: 0,
  }
  say(g, `BUILDING ${building}: FIND ${g.itemsTotal} FILES`, 200)
  rebuildSolids(g)
  g.camY = cameraTarget(g)
  g.prevCamY = g.camY
  return g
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
  const out: Body[] = []
  if (playerActive(g.player)) out.push(g.player.body)
  for (const e of g.enemies) if (isAlive(e)) out.push(e.body)
  return out
}

function updateCars(g: Game, inp: InputSnapshot): void {
  const inside = carWithPlayerInside(g)
  const bodies = carriedBodies(g)
  const dir: -1 | 0 | 1 = inp.held.up ? -1 : inp.held.down ? 1 : 0
  for (const car of g.cars) {
    const rider = g.enemies.find((e) => e.mode === 'ride' && e.carId === car.id)
    // the roof car waits for the agent (and comes back up for them)
    const onRoof = car.a === 0 && g.player.floor === 0 && !g.player.dead
    controlCar(car, {
      playerDir: inside === car ? dir : null,
      enemyWish: onRoof ? 0 : (rider?.wishFloor ?? null),
      blocked:
        bodies.some((b) => straddles(b, car)) || (onRoof && car.floor === 0 && inside !== car),
    })
    const res = moveCar(car, bodies)
    if (res.arrived && inside === car) emit(g, 'ding')
    for (const b of [...res.crushedAbove, ...res.crushedBelow]) {
      if (b === g.player.body) killPlayer(g)
      const e = g.enemies.find((en) => en.body === b)
      if (e) killEnemy(g, e, 'crush')
    }
  }
}

export function killPlayer(g: Game, ignoreInvuln = false): void {
  const p = g.player
  if (p.dead || (p.invuln > 0 && !ignoreInvuln) || g.phase !== 'play') return
  p.dead = true
  p.deadTimer = 0
  p.ramp = null
  g.lives--
  g.phase = 'dying'
  g.phaseTimer = 110
  emit(g, 'playerDown')
}

export function killEnemy(g: Game, e: Enemy, cause: NonNullable<Enemy['deathCause']>): void {
  if (!isAlive(e)) return
  e.mode = 'dead'
  e.deathCause = cause
  e.timer = 45
  e.carId = null
  e.body.vx = 0
  if (cause === 'kick') e.body.vy = -1.5
  const pts =
    cause === 'shot'
      ? POINTS.shot
      : cause === 'kick'
        ? POINTS.kick
        : cause === 'crush'
          ? POINTS.crush
          : POINTS.lamp
  addScore(g, pts, centerX(e.body), e.body.y - 4)
  emit(g, cause === 'crush' ? 'crush' : cause === 'kick' ? 'kick' : 'enemyDown')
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
  p.body.ground = null
  p.fallPeak = null
  p.fallWarned = false
  p.invuln = RESPAWN_INVULN
  p.floor = floorAtFeet(p.body.y + p.body.h)
  g.enemies = g.enemies.filter((e) => Math.abs(e.floor - p.floor) > 1)
  g.bullets = []
  g.spawn.timer = Math.max(g.spawn.timer, 120)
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
  b.x = lerp(ramp.xTop, ramp.xBottom, t) - b.w / 2
  b.y = lerp(slabY(ramp.floor), slabY(ramp.floor + 1), t) - b.h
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

function tryEnterDoor(g: Game, p: Player): boolean {
  const cx = centerX(p.body)
  const door = g.doors.find((d) => d.marked && !d.collected && atDoor(d, p.floor, cx))
  if (!door) return false
  door.collected = true
  door.open = 50
  p.inDoor = { doorId: door.id, timer: 50 }
  p.body.vx = 0
  g.items++
  addScore(g, POINTS.file, door.x + 7, slabY(door.floor) - 30)
  emit(g, 'item')
  if (g.items >= g.itemsTotal) {
    say(g, 'ALL FILES! GET TO THE GARAGE', 200)
    emit(g, 'allItems')
  } else say(g, `FILE ${g.items} OF ${g.itemsTotal}`, 90)
  return true
}

function shoot(g: Game, p: Player): void {
  const live = g.bullets.filter((b) => b.owner === 'player').length
  if (p.shootCooldown > 0 || live >= MAX_PLAYER_BULLETS) return
  const b = p.body
  const y = b.y + (p.crouching ? 4 : 6)
  const x = p.facing > 0 ? b.x + b.w : b.x - 4
  g.bullets.push(makeBullet('player', x, y, p.facing * PLAYER_BULLET_SPEED))
  p.shootCooldown = PLAYER_SHOT_COOLDOWN
  p.muzzle = 5
  emit(g, 'shoot')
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

  if (p.inDoor) {
    if (--p.inDoor.timer <= 0) p.inDoor = null
    return
  }

  if (p.ramp) {
    p.fallPeak = null
    if (inp.pressed.shoot) shoot(g, p)
    updateRamp(g, p, inp)
    p.floor = floorAtFeet(b.y + b.h)
    return
  }

  const inside = carWithPlayerInside(g)
  if (b.onGround && !inside && !p.crouching) {
    if (inp.pressed.up && tryEnterDoor(g, p)) return
    if (tryEnterRamp(g, p, inp)) {
      updateRamp(g, p, inp)
      return
    }
  }

  const wantCrouch = inp.held.down && b.onGround && !inside
  if (wantCrouch !== p.crouching) {
    if (wantCrouch) {
      setHeight(b, CROUCH_H)
      p.crouching = true
    } else {
      setHeight(b, STAND_H)
      if (g.solids.some((s) => overlaps(b, s))) setHeight(b, CROUCH_H)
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
  if (inp.pressed.shoot) shoot(g, p)
  const wasAir = !b.onGround
  moveBody(b, g.solids)
  if (dx !== 0 && b.onGround) p.anim++
  if (wasAir && b.onGround) p.anim = 0
  p.floor = floorAtFeet(b.y + b.h)
  if (trackFall(g, p)) return
  if (
    b.onGround &&
    b.ground?.kind === 'slab' &&
    !isOverGap(g.level, p.floor, b.x - 6, b.x + b.w + 6)
  ) {
    p.lastSafe = { x: b.x, y: b.y + b.h - STAND_H }
  }

  // jump-kick: airborne contact knocks a warden out
  if (!b.onGround) {
    for (const e of g.enemies) {
      if (!isAlive(e) || e.mode === 'emerge' || !overlaps(b, e.body)) continue
      killEnemy(g, e, 'kick')
      b.vy = Math.min(b.vy, -1.6)
      break
    }
  }
}

/**
 * Fall damage: remember the highest point while airborne, judge it on landing
 * (slab, car floor or car roof). Riding a moving car keeps you grounded, so it
 * never counts as a fall. Returns true when the landing was fatal.
 */
function trackFall(g: Game, p: Player): boolean {
  const feetY = p.body.y + p.body.h
  if (!p.body.onGround) {
    p.fallPeak = p.fallPeak === null ? feetY : Math.min(p.fallPeak, feetY)
    if (!p.fallWarned && isLethalFall(p.fallPeak, feetY)) {
      p.fallWarned = true
      emit(g, 'fallWhistle')
    }
    return false
  }
  const peak = p.fallPeak
  p.fallPeak = null
  p.fallWarned = false
  if (peak !== null && isLethalFall(peak, feetY)) {
    emit(g, 'fallThud')
    killPlayer(g, true)
    return true
  }
  return false
}

function breakLight(g: Game, l: Light): void {
  l.broken = true
  l.fallY = lightRect(l).y
  l.fallV = 0
  g.dark[l.floor] = DARK_TICKS
  addScore(g, POINTS.light, l.x + 5, lightRect(l).y + 10)
  emit(g, 'lamp')
}

function updateBullets(g: Game): void {
  const p = g.player
  const keep = []
  for (const bl of g.bullets) {
    bl.prevX = bl.x
    bl.x += bl.vx
    bl.life--
    let dead = bl.life <= 0 || bl.x < WALL_L - 4 || bl.x > WALL_R
    if (!dead && g.solids.some((s) => overlaps(bl, s))) dead = true
    if (!dead && bl.owner === 'player') {
      const hit = g.enemies.find((e) => isAlive(e) && overlaps(bl, e.body))
      if (hit) {
        killEnemy(g, hit, 'shot')
        dead = true
      }
      const lamp = !dead && g.lights.find((l) => !l.broken && overlaps(bl, lightRect(l)))
      if (lamp) {
        breakLight(g, lamp)
        dead = true
      }
    }
    if (!dead && bl.owner === 'enemy' && playerActiveOrRamp(p) && overlaps(bl, p.body)) {
      killPlayer(g)
      dead = true
    }
    if (!dead) keep.push(bl)
  }
  g.bullets = keep
}

function playerActiveOrRamp(p: Player): boolean {
  return !p.dead && p.inDoor === null && p.invuln <= 0
}

function updateLights(g: Game): void {
  for (let f = 0; f < g.dark.length; f++) if ((g.dark[f] ?? 0) > 0) g.dark[f] = (g.dark[f] ?? 0) - 1
  for (const l of g.lights) {
    if (l.fallY === null) continue
    l.fallV += 0.2
    l.fallY += l.fallV
    const box = { x: l.x, y: l.fallY, w: 10, h: 6 }
    for (const e of g.enemies) if (isAlive(e) && overlaps(box, e.body)) killEnemy(g, e, 'lamp')
    if (l.fallY + 6 >= slabY(l.floor)) l.fallY = null
  }
}

function updateDoors(g: Game): void {
  for (const d of g.doors) if (d.open > 0) d.open--
}

function spawnEnemies(g: Game): void {
  const p = g.player
  const door = stepSpawner(
    g.spawn,
    {
      doors: g.doors,
      playerFloor: p.floor,
      playerX: centerX(p.body),
      aliveEnemies: g.enemies.filter(isAlive).length,
      difficulty: g.diff,
    },
    g.rng,
  )
  if (!door) return
  const e = makeEnemy(g.nextEnemyId++, door.x + 3, slabY(door.floor), door.id)
  e.floor = door.floor
  g.enemies.push(e)
  const d = g.doors.find((x) => x.id === door.id)
  if (d) d.open = 30
  emit(g, 'door')
}

function updateEnemies(g: Game): void {
  for (const e of g.enemies) updateEnemy(g, e)
  const pf = g.player.floor
  g.enemies = g.enemies.filter(
    (e) => !(e.mode === 'dead' && e.timer <= 0) && Math.abs(e.floor - pf) <= 3,
  )
}

function checkExit(g: Game): void {
  const p = g.player
  if (g.lockedCooldown > 0) g.lockedCooldown--
  if (p.dead || p.floor !== FLOORS || !p.body.onGround || centerX(p.body) < EXIT_X) return
  if (g.items >= g.itemsTotal) {
    g.phase = 'clear'
    emit(g, 'clear')
  } else if (g.lockedCooldown <= 0) {
    const left = g.itemsTotal - g.items
    say(g, `LOCKED: ${left} FILE${left === 1 ? '' : 'S'} LEFT UPSTAIRS`, 150)
    emit(g, 'locked')
    g.lockedCooldown = 180
  }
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
    const b = g.player.body
    b.prevX = b.x
    b.prevY = b.y
    g.player.deadTimer++
    g.prevCamY = g.camY
    for (const e of g.enemies) {
      e.body.prevX = e.body.x
      e.body.prevY = e.body.y
    }
    for (const c of g.cars) c.prevY = c.y
    for (const bl of g.bullets) bl.prevX = bl.x
    if (--g.phaseTimer <= 0) {
      if (g.lives <= 0) g.phase = 'over'
      else respawn(g)
    }
    return
  }
  updateCars(g, inp)
  rebuildSolids(g)
  updatePlayer(g, inp)
  updateEnemies(g)
  updateBullets(g)
  updateLights(g)
  updateDoors(g)
  if (g.phase === 'play') spawnEnemies(g)
  checkExit(g)
  updateCamera(g)
}
