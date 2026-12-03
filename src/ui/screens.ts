import { SCREEN_H, SCREEN_W } from '../core/constants'
import { drawText, drawTextCentered, textWidth } from '../render/font'
import { PAL } from '../render/palette'
import { drawMoon } from '../render/renderer'
import type { App } from '../state/machine'
import { floorLabel } from '../world/geometry'
import { dimScreen } from './hud'

export const GAME_TITLE = 'THIRTY DOWN'

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}

function starfield(ctx: CanvasRenderingContext2D, t: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, SCREEN_H)
  g.addColorStop(0, PAL.skyTop)
  g.addColorStop(1, PAL.skyLow)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H)
  for (let i = 0; i < 60; i++) {
    const x = (i * 97 + 13) % SCREEN_W
    const y = (i * 53 + 7) % 150
    if ((t + i * 17) % 200 < 170) px(ctx, x, y, 1, 1, PAL.star)
  }
  drawMoon(ctx, 214, 16, PAL.skyTop)
}

function tower(ctx: CanvasRenderingContext2D, t: number): void {
  const x = 22
  const w = 54
  const top = 70
  px(ctx, x, top, w, SCREEN_H - top, '#151026')
  px(ctx, x + 20, top - 10, 14, 10, '#151026')
  px(ctx, x + 26, top - 22, 2, 12, '#151026')
  if ((t >> 4) % 2 === 0) px(ctx, x + 26, top - 23, 2, 2, PAL.red)
  for (let fy = top + 6; fy < SCREEN_H; fy += 9) {
    for (let fx = x + 4; fx < x + w - 4; fx += 7) {
      if (fx > x + 22 && fx < x + 32) continue
      const lit = ((fx * 7 + fy * 3) >> 2) % 4 === 0
      px(ctx, fx, fy, 4, 4, lit ? PAL.windowLit : '#2a2148')
    }
  }
  // glass shaft with a moving car
  px(ctx, x + 23, top + 2, 8, SCREEN_H - top, '#0b0818')
  const cy = top + 4 + ((Math.sin(t / 70) + 1) / 2) * 120
  px(ctx, x + 24, cy, 6, 9, PAL.car)
  px(ctx, x + 25, cy + 2, 4, 3, PAL.carLight)
  // the agent dropping down a rope from the roof
  const ay = top - 6 + ((t >> 1) % 40)
  px(ctx, x + 44, top - 14, 1, ay - top + 14, '#cfc6f2')
  px(ctx, x + 43, ay, 3, 2, '#3b2414')
  px(ctx, x + 43, ay + 2, 3, 3, PAL.van)
  px(ctx, x + 43, ay + 2, 3, 1, PAL.accent)
}

function skyline(ctx: CanvasRenderingContext2D): void {
  for (let i = 0; i < 14; i++) {
    const bx = 80 + i * 13
    const h = 24 + ((i * 37) % 40)
    px(ctx, bx, SCREEN_H - h, 12, h, PAL.city)
    for (let y = SCREEN_H - h + 4; y < SCREEN_H - 4; y += 6) {
      if ((i + y) % 3 === 0) px(ctx, bx + 3, y, 2, 2, PAL.cityLit)
    }
  }
}

export function drawTitle(ctx: CanvasRenderingContext2D, app: App): void {
  const t = app.timer
  starfield(ctx, t)
  skyline(ctx)
  tower(ctx, t)

  const cx = 160
  drawTextCentered(ctx, 'THIRTY', cx + 2, 34, '#3a1029', 4)
  drawTextCentered(ctx, 'THIRTY', cx, 32, PAL.pink, 4)
  drawTextCentered(ctx, 'DOWN', cx + 2, 58, '#3a1029', 4)
  drawTextCentered(ctx, 'DOWN', cx, 56, PAL.accent, 4)
  // falling arrow motif
  for (let i = 0; i < 3; i++) {
    const ay = 80 + (((t >> 2) + i * 4) % 12)
    px(ctx, cx - 1, ay, 3, 1, PAL.teal)
  }
  drawTextCentered(ctx, 'AN ELEVATOR ESPIONAGE CAPER', cx, 96, PAL.label)

  if ((t >> 5) % 2 === 0) drawTextCentered(ctx, 'PRESS ENTER', cx, 112, PAL.text, 2)
  drawTextCentered(ctx, `HI ${String(app.hiScore).padStart(7, '0')}`, cx, 132, PAL.accent)

  const lines: [string, string][] = [
    ['ARROWS/WASD', 'MOVE'],
    ['Z/SPACE', 'JUMP'],
    ['X', 'SHOOT'],
    ['DOWN', 'CROUCH'],
    ['UP', 'ENTER PINK DOOR'],
    ['IN LIFT', 'UP/DOWN TO RIDE'],
    ['P / M', 'PAUSE / MUTE'],
  ]
  ctx.fillStyle = 'rgba(10,6,24,0.78)'
  ctx.fillRect(cx - 78, 141, 156, 79)
  ctx.fillStyle = PAL.hudLine
  ctx.fillRect(cx - 78, 141, 156, 1)
  let y = 146
  for (const [k, v] of lines) {
    drawText(ctx, k, cx - 4 - textWidth(k), y, PAL.teal)
    drawText(ctx, v, cx + 4, y, PAL.text)
    y += 7
  }
  drawTextCentered(ctx, 'GRAB EVERY FILE, THEN HIT THE GARAGE', cx, 199, PAL.dim)
  drawTextCentered(ctx, app.musicHint || 'AN ORIGINAL GAME 2026', cx, 211, '#8f86c8')
}

export function drawPaused(ctx: CanvasRenderingContext2D, muted: boolean, hint = ''): void {
  dimScreen(ctx)
  drawTextCentered(ctx, 'PAUSED', SCREEN_W / 2, 92, PAL.text, 3)
  drawTextCentered(ctx, 'P TO RESUME', SCREEN_W / 2, 120, PAL.dim)
  drawTextCentered(ctx, muted ? 'SOUND OFF  (M)' : 'SOUND ON  (M)', SCREEN_W / 2, 130, PAL.dim)
  if (hint) drawTextCentered(ctx, hint, SCREEN_W / 2, 140, PAL.dim)
}

export function drawLevelClear(ctx: CanvasRenderingContext2D, app: App): void {
  const g = app.game
  dimScreen(ctx, 0.55)
  const n = g?.building ?? 1
  drawTextCentered(ctx, `BUILDING ${n}`, SCREEN_W / 2, 70, PAL.text, 2)
  drawTextCentered(ctx, 'CLEARED', SCREEN_W / 2, 86, PAL.teal, 3)
  if (app.timer > 30) drawTextCentered(ctx, `BONUS ${app.bonus}`, SCREEN_W / 2, 116, PAL.accent, 2)
  if (app.timer > 70) {
    drawTextCentered(ctx, `NEXT: BUILDING ${n + 1}`, SCREEN_W / 2, 140, PAL.text)
    drawTextCentered(ctx, 'MORE WARDENS. FASTER TRIGGERS.', SCREEN_W / 2, 150, PAL.dim)
  }
  // the getaway car speeding off
  const x = -30 + ((app.timer * 2) % (SCREEN_W + 60))
  px(ctx, x, 180, 24, 7, PAL.van)
  px(ctx, x + 5, 174, 13, 6, PAL.vanDark)
  px(ctx, x + 3, 186, 5, 4, '#111')
  px(ctx, x + 17, 186, 5, 4, '#111')
  for (let i = 1; i < 5; i++) px(ctx, x - i * 6, 182 + (i % 2), 4, 1, PAL.dim)
}

export function drawGameOver(ctx: CanvasRenderingContext2D, app: App): void {
  const g = app.game
  dimScreen(ctx, 0.75)
  drawTextCentered(ctx, 'MISSION', SCREEN_W / 2, 64, PAL.red, 3)
  drawTextCentered(ctx, 'FAILED', SCREEN_W / 2, 84, PAL.red, 3)
  if (!g) return
  drawTextCentered(ctx, `SCORE ${String(g.score).padStart(7, '0')}`, SCREEN_W / 2, 116, PAL.text, 2)
  const best = g.score > app.startHi && g.score > 0
  if (best && (app.timer >> 4) % 2 === 0) {
    drawTextCentered(ctx, 'NEW HIGH SCORE!', SCREEN_W / 2, 134, PAL.accent, 1)
  } else if (!best) {
    drawTextCentered(
      ctx,
      `HI ${String(app.hiScore).padStart(7, '0')}`,
      SCREEN_W / 2,
      134,
      PAL.accent,
    )
  }
  drawTextCentered(
    ctx,
    `BUILDING ${g.building}  FLOOR ${floorLabel(g.player.floor)}  FILES ${g.items}/${g.itemsTotal}`,
    SCREEN_W / 2,
    150,
    PAL.dim,
  )
  if (app.timer > 60 && (app.timer >> 5) % 2 === 0) {
    drawTextCentered(ctx, 'PRESS ENTER', SCREEN_W / 2, 176, PAL.text)
  }
}
