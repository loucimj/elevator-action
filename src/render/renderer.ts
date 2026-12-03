import {
  CAR_H,
  CAR_W,
  DOOR_H,
  DOOR_W,
  EXIT_X,
  FLOORS,
  HUD_H,
  RAMP_SPAN,
  SCREEN_H,
  SCREEN_W,
  SLAB,
  TOP,
  VIEW_H,
  WALL_L,
  WALL_R,
  WORLD_H,
} from '../core/constants'
import { lerp } from '../core/math'
import { makeRng, next } from '../core/rng'
import { isMoving, type Car } from '../entities/elevator'
import type { Game } from '../logic/game'
import { carTopAt, floorAtFeet, floorLabel, roomTop, slabSegments, slabY } from '../world/geometry'
import type { Level, RampDef } from '../world/level'
import { drawText } from './font'
import { PAL } from './palette'
import { bakeAll, type SpriteSheet, type Sprites } from './sprites'

export interface Renderer {
  buf: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  sprites: Sprites
  stars: { x: number; y: number; tw: number }[]
  skyline: { x: number; w: number; h: number; lit: number[] }[]
}

export function createRenderer(): Renderer {
  const buf = document.createElement('canvas')
  buf.width = SCREEN_W
  buf.height = SCREEN_H
  const ctx = buf.getContext('2d')
  if (!ctx) throw new Error('2d context unavailable')
  ctx.imageSmoothingEnabled = false
  const rng = makeRng(1984)
  const stars = Array.from({ length: 40 }, () => ({
    x: Math.floor(next(rng) * SCREEN_W),
    y: Math.floor(next(rng) * (TOP - 6)),
    tw: Math.floor(next(rng) * 60),
  }))
  const skyline: Renderer['skyline'] = []
  for (let x = -4; x < SCREEN_W;) {
    const w = 10 + Math.floor(next(rng) * 18)
    const h = 8 + Math.floor(next(rng) * 26)
    const lit = Array.from({ length: 6 }, () => Math.floor(next(rng) * w * h))
    skyline.push({ x, w, h, lit })
    x += w + Math.floor(next(rng) * 3)
  }
  return { buf, ctx, sprites: bakeAll(), stars, skyline }
}

/** Integer-scale the 256x224 buffer into the window canvas, letterboxed, Retina aware. */
export function present(r: Renderer, screen: HTMLCanvasElement): void {
  const dpr = window.devicePixelRatio || 1
  const cw = Math.max(1, Math.floor(screen.clientWidth * dpr))
  const ch = Math.max(1, Math.floor(screen.clientHeight * dpr))
  if (screen.width !== cw || screen.height !== ch) {
    screen.width = cw
    screen.height = ch
  }
  const ctx = screen.getContext('2d')
  if (!ctx) return
  const fit = Math.min(cw / SCREEN_W, ch / SCREEN_H)
  const k = fit >= 1 ? Math.floor(fit) : fit
  const w = Math.round(SCREEN_W * k)
  const h = Math.round(SCREEN_H * k)
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = PAL.black
  ctx.fillRect(0, 0, cw, ch)
  ctx.drawImage(r.buf, Math.floor((cw - w) / 2), Math.floor((ch - h) / 2), w, h)
}

function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
) {
  ctx.fillStyle = c
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}

function drawSky(r: Renderer, tick: number): void {
  const { ctx } = r
  const g = ctx.createLinearGradient(0, 0, 0, TOP)
  g.addColorStop(0, PAL.skyTop)
  g.addColorStop(1, PAL.skyLow)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, SCREEN_W, TOP)
  for (const s of r.stars) {
    if ((tick + s.tw * 7) % 240 < 200) rect(ctx, s.x, s.y, 1, 1, PAL.star)
  }
  drawMoon(ctx, 206, 8, PAL.skyTop)
  for (const b of r.skyline) {
    const y = TOP - b.h
    rect(ctx, b.x, y, b.w, b.h, PAL.city)
    for (const l of b.lit) {
      const lx = b.x + 2 + (l % Math.max(1, b.w - 4))
      const ly = y + 2 + (Math.floor(l / b.w) % Math.max(1, b.h - 4))
      if ((lx + ly) % 3 === 0) rect(ctx, lx, ly, 1, 1, PAL.cityLit)
    }
  }
}

const MOON = [
  '..####..',
  '.######.',
  '########',
  '########',
  '########',
  '########',
  '.######.',
  '..####..',
]

/** Pixel crescent: a disc with an offset disc of sky colour bitten out of it. */
export function drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number, sky: string): void {
  MOON.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== '#') continue
      const bite = MOON[j - 1]?.[i - 3] === '#'
      rect(ctx, x + i, y + j, 1, 1, bite ? sky : '#f3ecd0')
    }
  })
}

function drawRoom(ctx: CanvasRenderingContext2D, level: Level, f: number): void {
  const top = roomTop(f)
  const h = slabY(f) - top
  const tint = level.tints[f] ?? 0
  if (f === FLOORS) {
    rect(ctx, WALL_L, top, WALL_R - WALL_L, h, PAL.garage)
    for (let x = WALL_L + 10; x < EXIT_X - 10; x += 30)
      rect(ctx, x, slabY(f) - 2, 14, 1, PAL.garageLine)
    rect(ctx, WALL_L, top + 6, WALL_R - WALL_L, 2, '#3a3a44')
    return
  }
  rect(ctx, WALL_L, top, WALL_R - WALL_L, h, PAL.walls[tint] ?? PAL.walls[0] ?? '#000')
  ctx.fillStyle = PAL.stripe
  for (let x = WALL_L + 6; x < WALL_R; x += 12) ctx.fillRect(x, top, 1, h - 12)
  rect(ctx, WALL_L, slabY(f) - 12, WALL_R - WALL_L, 12, PAL.wainscot[tint] ?? '#000')
  rect(ctx, WALL_L, slabY(f) - 12, WALL_R - WALL_L, 1, 'rgba(255,255,255,0.08)')
}

function drawFloorLabel(ctx: CanvasRenderingContext2D, f: number): void {
  const label = floorLabel(f)
  const y = f === 0 ? slabY(0) - 8 : roomTop(f) + 4
  rect(ctx, WALL_L + 1, y - 1, label.length * 4 + 3, 7, '#100c1f')
  drawText(ctx, label, WALL_L + 3, y, PAL.label)
}

function drawShaft(
  ctx: CanvasRenderingContext2D,
  s: { x: number; a: number; b: number },
  tick: number,
) {
  const top = carTopAt(s.a)
  const bottom = slabY(s.b)
  rect(ctx, s.x, top, CAR_W, bottom - top, PAL.shaft)
  rect(ctx, s.x + 7, top, 1, bottom - top, PAL.cable)
  rect(ctx, s.x + 16, top, 1, bottom - top, PAL.cable)
  for (let y = top + ((tick >> 2) % 8); y < bottom; y += 8) rect(ctx, s.x + 1, y, 1, 3, '#1a1530')
  if (s.a === 0) {
    rect(ctx, s.x - 3, top - SLAB - 8, CAR_W + 6, 8, PAL.housing)
    rect(ctx, s.x - 3, top - SLAB - 8, CAR_W + 6, 1, '#6b5f94')
    rect(ctx, s.x + 9, top - SLAB - 6, 6, 3, (tick >> 4) % 2 ? '#ff6b6b' : '#5a2030')
    rect(ctx, s.x - 3, top - SLAB, 3, SLAB + 3, PAL.housing)
    rect(ctx, s.x + CAR_W, top - SLAB, 3, SLAB + 3, PAL.housing)
  }
}

function drawRamp(ctx: CanvasRenderingContext2D, r: RampDef, tick: number): void {
  const y0 = slabY(r.floor)
  const y1 = slabY(r.floor + 1)
  const dir = Math.sign(r.xBottom - r.xTop)
  const steps = 8
  const sw = RAMP_SPAN / steps
  const sh = (y1 - y0) / steps
  if (r.kind === 'stairs') {
    for (let i = 0; i < steps; i++) {
      const x = dir > 0 ? r.xTop + i * sw : r.xTop - (i + 1) * sw
      const y = y0 + (i + 1) * sh
      rect(ctx, x, y, sw, y1 - y, PAL.stairs)
      rect(ctx, x, y, sw, 1, PAL.stairsEdge)
    }
  } else {
    for (let i = 0; i < RAMP_SPAN; i++) {
      const x = r.xTop + dir * i
      const y = y0 + (i * (y1 - y0)) / RAMP_SPAN
      rect(ctx, x, y + 2, 1, 6, PAL.escalator)
      if ((i + (tick >> 1)) % 6 === 0) rect(ctx, x, y + 1, 1, 2, PAL.escalatorStep)
    }
    rect(ctx, r.xBottom - (dir > 0 ? 0 : 2), y1 - 8, 2, 8, PAL.escalator)
  }
  // handrail
  for (let i = 0; i <= RAMP_SPAN; i += 2) {
    const x = r.xTop + dir * i
    const y = y0 + (i * (y1 - y0)) / RAMP_SPAN - 12
    rect(ctx, x, y, 2, 1, PAL.rail)
  }
  // landing grate on the upper slab
  const gx = dir > 0 ? r.xTop - 2 : r.xTop - 10
  rect(ctx, gx, y0, 12, 2, '#2a2342')
}

function drawSlabs(ctx: CanvasRenderingContext2D, level: Level, f: number): void {
  for (const s of slabSegments(level, f)) {
    if (f === FLOORS) {
      rect(ctx, s.x, s.y, s.w, s.h, '#1b1a22')
      rect(ctx, s.x, s.y, s.w, 2, '#55555f')
      continue
    }
    rect(ctx, s.x, s.y, s.w, SLAB, PAL.slab)
    rect(ctx, s.x, s.y, s.w, 1, PAL.slabTop)
    rect(ctx, s.x, s.y + SLAB - 1, s.w, 1, PAL.slabUnder)
  }
}

function drawCar(ctx: CanvasRenderingContext2D, car: Car, alpha: number): void {
  const y = Math.round(lerp(car.prevY, car.y, alpha))
  const x = car.x
  rect(ctx, x, y, CAR_W, CAR_H, PAL.carInside)
  rect(ctx, x + 3, y + SLAB + 1, CAR_W - 6, 2, PAL.carLight)
  rect(ctx, x, y, CAR_W, SLAB, PAL.car)
  rect(ctx, x, y, CAR_W, 1, '#ffd08a')
  rect(ctx, x, y + CAR_H - SLAB, CAR_W, SLAB, PAL.car)
  rect(ctx, x, y + CAR_H - SLAB, CAR_W, 1, '#ffd08a')
  rect(ctx, x, y, 2, CAR_H, PAL.carFrame)
  rect(ctx, x + CAR_W - 2, y, 2, CAR_H, PAL.carFrame)
  // cable
  const shaftTop = carTopAt(car.a)
  if (y > shaftTop) rect(ctx, x + 11, shaftTop, 2, y - shaftTop, '#4a4170')
  if (isMoving(car)) {
    // closed gates while travelling
    for (let gy = y + SLAB + 4; gy < y + CAR_H - SLAB; gy += 4) {
      rect(ctx, x + 2, gy, 3, 1, PAL.carDoor)
      rect(ctx, x + CAR_W - 5, gy, 3, 1, PAL.carDoor)
    }
  }
}

/** Little call lamps beside each landing; lit where the car is waiting. */
function drawCarIndicators(ctx: CanvasRenderingContext2D, g: Game, f0: number, f1: number): void {
  for (const car of g.cars) {
    for (let f = Math.max(car.a, f0); f <= Math.min(car.b, f1); f++) {
      const here = car.target === null && car.floor === f
      const y = slabY(f) - 30
      const x = car.x + CAR_W + 2
      if (x + 3 > WALL_R) continue
      rect(ctx, x, y, 3, 5, '#141024')
      rect(ctx, x + 1, y + 1, 1, 1, here ? '#7dff9a' : '#2c4a33')
      const goingDown = car.target !== null && car.target > car.floor
      const goingUp = car.target !== null && car.target < car.floor
      rect(ctx, x + 1, y + 3, 1, 1, goingUp || goingDown ? '#ffb347' : '#4a3a24')
    }
  }
}

function drawSprite(
  ctx: CanvasRenderingContext2D,
  sheet: SpriteSheet,
  feetX: number,
  feetY: number,
  facing: 1 | -1,
): void {
  const img = facing === 1 ? sheet.right : sheet.left
  const ox = facing === 1 ? 6 : sheet.w - 6
  ctx.drawImage(img, Math.round(feetX - ox), Math.round(feetY - sheet.h))
}

function drawPlayer(r: Renderer, g: Game, alpha: number): void {
  const { ctx } = r
  const p = g.player
  if (p.inDoor) return
  if (p.invuln > 0 && (p.invuln >> 2) % 2 === 0 && !p.dead) return
  const b = p.body
  const x = lerp(b.prevX, b.x, alpha) + b.w / 2
  const y = lerp(b.prevY, b.y, alpha) + b.h
  const a = r.sprites.agent
  let sheet = a.stand
  if (p.dead) {
    ctx.save()
    ctx.translate(Math.round(x), Math.round(y))
    ctx.rotate((Math.min(p.deadTimer, 20) / 20) * (Math.PI / 2) * -p.facing)
    ctx.globalAlpha = p.deadTimer > 60 ? Math.max(0, 1 - (p.deadTimer - 60) / 40) : 1
    ctx.drawImage(p.facing === 1 ? a.stand.right : a.stand.left, -6, -a.stand.h)
    ctx.restore()
    return
  }
  if (p.crouching) sheet = a.crouch
  else if (!b.onGround && !p.ramp) sheet = a.kick
  else if (Math.abs(b.vx) > 0 || p.ramp) sheet = (p.anim >> 3) % 2 === 0 ? a.walk1 : a.walk2
  drawSprite(ctx, sheet, x, y, p.facing)
  if (p.muzzle > 0) {
    const my = b.y + (p.crouching ? 4 : 6)
    const mx = p.facing === 1 ? x + 7 : x - 9
    rect(ctx, mx, my - 1, 2, 3, PAL.bulletP)
  }
}

export function drawWorld(r: Renderer, g: Game, alpha: number): void {
  const { ctx } = r
  const camY = Math.round(lerp(g.prevCamY, g.camY, alpha))
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, HUD_H, SCREEN_W, VIEW_H)
  ctx.clip()
  ctx.translate(0, HUD_H - camY)
  rect(ctx, 0, camY, SCREEN_W, VIEW_H, PAL.black)
  if (camY < TOP) drawSky(r, g.tick)

  const f0 = Math.max(0, floorAtFeet(camY) - 1)
  const f1 = Math.min(FLOORS, floorAtFeet(camY + VIEW_H) + 1)
  const level = g.level

  for (let f = Math.max(1, f0); f <= f1; f++) drawRoom(ctx, level, f)
  for (const s of level.shafts) drawShaft(ctx, s, g.tick)
  for (const rp of level.ramps) if (rp.floor + 1 >= f0 && rp.floor <= f1) drawRamp(ctx, rp, g.tick)
  drawDoors(r, g, f0, f1)
  drawExit(ctx, g)
  for (let f = f0; f <= f1; f++) drawSlabs(ctx, level, f)
  for (const car of g.cars) drawCar(ctx, car, alpha)
  drawCarIndicators(ctx, g, f0, f1)
  drawLights(r, g, f0, f1)
  for (let f = f0; f <= f1; f++) drawFloorLabel(ctx, f)
  drawActors(r, g, alpha)
  drawPlayer(r, g, alpha)
  drawOverlays(r, g, f0, f1, alpha)
  drawFacade(ctx, camY)
  ctx.restore()
  if (g.phase === 'dying' && g.phaseTimer > 96) {
    ctx.fillStyle = 'rgba(255,60,80,0.25)'
    ctx.fillRect(0, HUD_H, SCREEN_W, VIEW_H)
  }
}

function drawFacade(ctx: CanvasRenderingContext2D, camY: number): void {
  const top = Math.max(slabY(0) - 4, camY)
  const bottom = Math.min(WORLD_H, camY + VIEW_H)
  if (bottom <= top) return
  for (const x0 of [0, WALL_R]) {
    const w = x0 === 0 ? WALL_L : SCREEN_W - WALL_R
    rect(ctx, x0, top, w, bottom - top, PAL.facade)
    rect(ctx, x0 === 0 ? WALL_L - 1 : WALL_R, top, 1, bottom - top, PAL.facadeEdge)
    const start = Math.floor((top - TOP) / 12) * 12 + TOP
    for (let y = start; y < bottom; y += 12) {
      const lit = ((y * 13 + x0) >> 3) % 5 === 0
      rect(ctx, x0 + 2, y + 3, w - 4, 5, lit ? PAL.windowLit : PAL.window)
    }
  }
}

function drawDoors(r: Renderer, g: Game, f0: number, f1: number): void {
  const { ctx } = r
  for (const d of g.doors) {
    if (d.floor < f0 || d.floor > f1) continue
    const y = slabY(d.floor) - DOOR_H
    const frame = d.marked && !d.collected ? PAL.doorMarkedFrame : PAL.doorPlainFrame
    const fill = d.marked ? (d.collected ? PAL.doorDone : PAL.doorMarked) : PAL.doorPlain
    rect(ctx, d.x - 2, y - 2, DOOR_W + 4, DOOR_H + 2, frame)
    if (d.open > 0) {
      const gap = Math.round(Math.min(1, d.open / 18) * (DOOR_W - 2))
      rect(ctx, d.x, y, DOOR_W, DOOR_H, PAL.doorDark)
      rect(ctx, d.x + gap, y, DOOR_W - gap, DOOR_H, fill)
    } else {
      rect(ctx, d.x, y, DOOR_W, DOOR_H, fill)
      rect(ctx, d.x + DOOR_W - 4, y + 13, 2, 2, '#d8c27a')
    }
    if (d.marked && !d.collected) {
      // file folder icon above the door
      const pulse = (g.tick >> 4) % 2 === 0
      rect(ctx, d.x + 3, y - 9, 8, 6, pulse ? PAL.fileIcon : PAL.pink)
      rect(ctx, d.x + 3, y - 10, 4, 1, pulse ? PAL.fileIcon : PAL.pink)
      rect(ctx, d.x + 4, y - 7, 6, 1, PAL.doorMarkedFrame)
    } else if (d.marked) {
      rect(ctx, d.x + 4, y + 8, 2, 2, PAL.teal)
      rect(ctx, d.x + 6, y + 10, 2, 2, PAL.teal)
      rect(ctx, d.x + 8, y + 6, 2, 4, PAL.teal)
    }
  }
}

function drawExit(ctx: CanvasRenderingContext2D, g: Game): void {
  const y = slabY(FLOORS)
  const open = g.items >= g.itemsTotal
  // getaway coupe
  rect(ctx, EXIT_X + 1, y - 11, 24, 7, PAL.van)
  rect(ctx, EXIT_X + 6, y - 17, 13, 6, PAL.vanDark)
  rect(ctx, EXIT_X + 8, y - 16, 4, 4, '#9fe8ff')
  rect(ctx, EXIT_X + 13, y - 16, 4, 4, '#9fe8ff')
  rect(ctx, EXIT_X + 3, y - 5, 5, 5, '#111')
  rect(ctx, EXIT_X + 18, y - 5, 5, 5, '#111')
  rect(ctx, EXIT_X + 23, y - 9, 2, 2, '#fff6b0')
  // exit sign
  rect(ctx, EXIT_X + 2, roomTop(FLOORS) + 6, 21, 9, '#0c0c12')
  drawText(ctx, 'EXIT', EXIT_X + 5, roomTop(FLOORS) + 8, open ? PAL.exitOn : PAL.exitOff)
  if (!open) {
    for (let yy = y - 26; yy < y; yy += 4) rect(ctx, EXIT_X - 3, yy, 2, 2, PAL.exitOff)
  }
}

function drawLights(r: Renderer, g: Game, f0: number, f1: number): void {
  const { ctx } = r
  for (const l of g.lights) {
    if (l.floor < f0 || l.floor > f1) continue
    const y = roomTop(l.floor)
    rect(ctx, l.x + 4, y, 2, 3, '#8a8170')
    if (!l.broken) {
      if ((g.dark[l.floor] ?? 0) <= 0) {
        ctx.fillStyle = PAL.lampGlow
        ctx.beginPath()
        ctx.moveTo(l.x + 1, y + 7)
        ctx.lineTo(l.x + 9, y + 7)
        ctx.lineTo(l.x + 26, slabY(l.floor))
        ctx.lineTo(l.x - 16, slabY(l.floor))
        ctx.closePath()
        ctx.fill()
      }
      rect(ctx, l.x, y + 3, 10, 4, PAL.lampShade)
      rect(ctx, l.x + 2, y + 7, 6, 1, '#fff3c4')
    } else if (l.fallY !== null) {
      rect(ctx, l.x, l.fallY, 10, 4, PAL.lampBroken)
    } else {
      rect(ctx, l.x + 1, slabY(l.floor) - 1, 3, 1, PAL.lampBroken)
      rect(ctx, l.x + 6, slabY(l.floor) - 1, 2, 1, PAL.lampBroken)
    }
  }
}

function drawActors(r: Renderer, g: Game, alpha: number): void {
  const { ctx } = r
  const w = r.sprites.warden
  for (const e of g.enemies) {
    const b = e.body
    const x = lerp(b.prevX, b.x, alpha) + b.w / 2
    const y = lerp(b.prevY, b.y, alpha) + b.h
    if (e.mode === 'emerge') {
      ctx.globalAlpha = 0.4 + 0.6 * (1 - e.timer / 28)
    }
    if (e.mode === 'dead') {
      ctx.save()
      ctx.globalAlpha = e.timer < 20 ? ((e.timer >> 1) % 2) * 0.8 : 1
      ctx.translate(Math.round(x), Math.round(y))
      if (e.deathCause === 'crush') ctx.scale(1.4, 0.3)
      else ctx.rotate(((45 - e.timer) / 45) * (Math.PI / 2) * -e.facing)
      ctx.drawImage(e.facing === 1 ? w.stand.right : w.stand.left, -6, -w.stand.h)
      ctx.restore()
      continue
    }
    let sheet = w.stand
    if (e.crouching) sheet = w.crouch
    else if (Math.abs(b.vx) > 0.05) sheet = (e.anim >> 3) % 2 === 0 ? w.walk1 : w.walk2
    drawSprite(ctx, sheet, x, y, e.facing)
    ctx.globalAlpha = 1
    if (e.mode === 'aim' && e.timer < 8) {
      const my = b.y + (e.crouching ? 4 : 6)
      rect(ctx, e.facing === 1 ? x + 7 : x - 9, my - 1, 2, 3, PAL.bulletE)
    }
  }
  for (const bl of g.bullets) {
    const x = lerp(bl.prevX, bl.x, alpha)
    const c = bl.owner === 'player' ? PAL.bulletP : PAL.bulletE
    rect(ctx, x, bl.y, bl.w, bl.h, c)
    rect(ctx, x - Math.sign(bl.vx) * 3, bl.y, 2, 1, c)
  }
}

function drawOverlays(r: Renderer, g: Game, f0: number, f1: number, alpha: number): void {
  const { ctx } = r
  for (let f = Math.max(1, f0); f <= f1; f++) {
    const t = g.dark[f] ?? 0
    if (t <= 0) continue
    const flicker = t < 40 && (t >> 2) % 2 === 0
    if (flicker) continue
    const top = roomTop(f)
    ctx.fillStyle = PAL.dark
    ctx.fillRect(WALL_L, top, WALL_R - WALL_L, slabY(f) - top)
    // only the wardens' visors glow in the dark
    for (const e of g.enemies) {
      if (e.floor !== f || e.mode === 'dead') continue
      const b = e.body
      const x = Math.round(lerp(b.prevX, b.x, alpha))
      const y = Math.round(lerp(b.prevY, b.y, alpha))
      const vy = y + (e.crouching ? 1 : 2)
      rect(ctx, e.facing === 1 ? x + 2 : x + 1, vy, 5, 1, PAL.visor)
    }
  }
}
