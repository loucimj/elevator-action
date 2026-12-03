import './style.css'
import { startLoop } from './core/loop'
import { lerp } from './core/math'
import { createInput } from './input/input'
import { createRenderer, drawWorld, present } from './render/renderer'
import { makeApp, updateApp } from './state/machine'
import { loadHiScore, saveHiScore } from './state/storage'
import { drawHud, drawPopups } from './ui/hud'
import { drawGameOver, drawLevelClear, drawPaused, drawTitle } from './ui/screens'

function boot(): void {
  const screen = document.getElementById('screen')
  if (!(screen instanceof HTMLCanvasElement)) throw new Error('missing #screen canvas')
  screen.tabIndex = 0
  screen.focus()
  const input = createInput(window)
  const renderer = createRenderer()
  const seed = 0x7d0e
  const app = makeApp(loadHiScore(), seed)

  startLoop({
    update() {
      const inp = input.poll()
      updateApp(app, inp, { saveHiScore })
    },
    render(alpha) {
      const ctx = renderer.ctx
      if (app.screen === 'title' || !app.game) {
        drawTitle(ctx, app)
      } else {
        const g = app.game
        const a = app.screen === 'playing' ? alpha : 1
        drawWorld(renderer, g, a)
        drawPopups(ctx, g, Math.round(lerp(g.prevCamY, g.camY, a)))
        drawHud(ctx, g, app.hiScore)
        if (app.screen === 'paused') drawPaused(ctx)
        if (app.screen === 'levelClear') drawLevelClear(ctx, app)
        if (app.screen === 'gameOver') drawGameOver(ctx, app)
      }
      present(renderer, screen)
    },
  })
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
else boot()
