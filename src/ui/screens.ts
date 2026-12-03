import { SCREEN_H, SCREEN_W } from '../core/constants'
import type { App } from '../state/machine'
import { drawTextCentered } from '../render/font'
import { PAL } from '../render/palette'
import { dimScreen } from './hud'

export function drawTitle(ctx: CanvasRenderingContext2D, app: App): void {
  ctx.fillStyle = PAL.skyTop
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H)
  drawTextCentered(ctx, 'THIRTY DOWN', SCREEN_W / 2, 60, PAL.text, 3)
  if ((app.timer >> 5) % 2 === 0)
    drawTextCentered(ctx, 'PRESS ENTER', SCREEN_W / 2, 150, PAL.accent)
}

export function drawPaused(ctx: CanvasRenderingContext2D): void {
  dimScreen(ctx)
  drawTextCentered(ctx, 'PAUSED', SCREEN_W / 2, 100, PAL.text, 2)
}

export function drawLevelClear(ctx: CanvasRenderingContext2D, app: App): void {
  dimScreen(ctx, 0.5)
  drawTextCentered(ctx, 'BUILDING CLEAR', SCREEN_W / 2, 90, PAL.teal, 2)
  drawTextCentered(ctx, `BONUS ${app.bonus}`, SCREEN_W / 2, 116, PAL.text)
}

export function drawGameOver(ctx: CanvasRenderingContext2D, _app: App): void {
  dimScreen(ctx, 0.7)
  drawTextCentered(ctx, 'MISSION FAILED', SCREEN_W / 2, 96, PAL.red, 2)
}
