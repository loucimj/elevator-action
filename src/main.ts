import './style.css'
import { createAudio } from './audio/audio'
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
  // VITE_START_FLOOR is a build-time testing aid; release builds start on the roof
  const startFloor = Number(import.meta.env.VITE_START_FLOOR ?? 0) || 0
  const app = makeApp(loadHiScore(), seed, startFloor)
  const audio = createAudio()
  let lastScreen = app.screen

  window.addEventListener('blur', () => {
    if (app.screen === 'playing') app.screen = 'paused'
  })

  startLoop({
    update() {
      if (input.anyActivity()) audio.unlock()
      const inp = input.poll()
      if (inp.pressed.mute) audio.toggleMute()
      updateApp(app, inp, { saveHiScore })
      if (app.game) {
        for (const e of app.game.events) audio.play(e.type)
        app.game.events = []
      }
      if (app.screen !== lastScreen) {
        if (app.screen === 'playing' && lastScreen === 'title') audio.play('start')
        if (app.screen === 'paused') audio.play('pause')
        if (app.screen === 'gameOver') audio.play('gameOver')
        lastScreen = app.screen
      }
      audio.setMusic(app.screen === 'playing' || app.screen === 'title')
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
        drawHud(ctx, g, app.hiScore, audio.isMuted())
        if (app.screen === 'paused') drawPaused(ctx, audio.isMuted())
        if (app.screen === 'levelClear') drawLevelClear(ctx, app)
        if (app.screen === 'gameOver') drawGameOver(ctx, app)
      }
      present(renderer, screen)
    },
  })
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
else boot()
