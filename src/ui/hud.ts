import { FLOORS, HUD_H, SCREEN_H, SCREEN_W } from '../core/constants'
import type { Game } from '../logic/game'
import { drawText, drawTextCentered, drawTextShadow, textWidth } from '../render/font'
import { PAL } from '../render/palette'
import { floorLabel } from '../world/geometry'

function pad(n: number, len: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(len, '0')
}

function lifeIcon(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = '#3b2414'
  ctx.fillRect(x + 1, y, 4, 2)
  ctx.fillStyle = '#f2c09b'
  ctx.fillRect(x + 1, y + 2, 4, 2)
  ctx.fillStyle = '#ff8a1c'
  ctx.fillRect(x, y + 4, 6, 1)
  ctx.fillStyle = '#2bb3a3'
  ctx.fillRect(x, y + 5, 6, 2)
}

export function drawHud(
  ctx: CanvasRenderingContext2D,
  g: Game,
  hiScore: number,
  muted = false,
): void {
  ctx.fillStyle = PAL.hudBg
  ctx.fillRect(0, 0, SCREEN_W, HUD_H)
  ctx.fillStyle = PAL.hudLine
  ctx.fillRect(0, HUD_H - 1, SCREEN_W, 1)
  drawText(ctx, 'SCORE', 4, 2, PAL.dim)
  drawText(ctx, pad(g.score, 7), 26, 2, PAL.text)
  drawText(ctx, 'HI', 4, 9, PAL.dim)
  drawText(ctx, pad(hiScore, 7), 26, 9, PAL.accent)

  const fl = `FL ${floorLabel(g.player.floor).padStart(2, ' ')}`
  drawText(ctx, fl, 92, 2, PAL.text)
  drawText(ctx, `BLDG ${g.building}`, 92, 9, PAL.dim)

  // depth gauge
  const gx = 132
  ctx.fillStyle = '#2a2148'
  ctx.fillRect(gx, 3, 3, 10)
  ctx.fillStyle = PAL.teal
  ctx.fillRect(gx, 3 + Math.round((g.player.floor / FLOORS) * 9), 3, 1)

  const files = `FILES ${hudItems(g)}`
  drawText(ctx, files, 142, 2, hudItemsDone(g) ? PAL.teal : PAL.pink)
  for (let i = 0; i < Math.min(g.lives, 6); i++) lifeIcon(ctx, 142 + i * 8, 8)
  if (muted) drawText(ctx, 'MUTE', 234, 9, PAL.dim)
  if ((g.dark[g.player.floor] ?? 0) > 0) drawText(ctx, 'DARK', 234, 2, PAL.visor)

  if (g.message) {
    const w = textWidth(g.message.text) + 8
    const x = Math.floor((SCREEN_W - w) / 2)
    ctx.fillStyle = 'rgba(10,6,24,0.85)'
    ctx.fillRect(x, HUD_H + 6, w, 11)
    drawTextCentered(ctx, g.message.text, SCREEN_W / 2, HUD_H + 9, PAL.text)
  }
}

function hudItems(g: Game): string {
  return `${g.items}/${g.itemsTotal}`
}

function hudItemsDone(g: Game): boolean {
  return g.items >= g.itemsTotal
}

export function drawPopups(ctx: CanvasRenderingContext2D, g: Game, camY: number): void {
  for (const p of g.popups) {
    drawTextShadow(
      ctx,
      p.text,
      Math.round(p.x - textWidth(p.text) / 2),
      Math.round(p.y - camY + HUD_H),
      PAL.bulletP,
    )
  }
}

export function dimScreen(ctx: CanvasRenderingContext2D, alpha = 0.6): void {
  ctx.fillStyle = `rgba(5,3,14,${alpha})`
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H)
}

export function drawNotice(
  ctx: CanvasRenderingContext2D,
  notice: { text: string; timer: number } | null,
): void {
  if (!notice) return
  const y = SCREEN_H - 16
  ctx.fillStyle = 'rgb(10,6,24)'
  ctx.fillRect(0, y, SCREEN_W, 11)
  ctx.fillStyle = PAL.hudLine
  ctx.fillRect(0, y, SCREEN_W, 1)
  drawTextCentered(ctx, notice.text, SCREEN_W / 2, y + 3, PAL.accent)
}
