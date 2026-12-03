import './style.css'
import { createAudio, type MusicName } from './audio/audio'
import {
  customFailed,
  customLoaded,
  failureMessage,
  initialChoice,
  musicHint,
  useBuiltIn,
  type KeyValueStore,
  type MusicChoice,
} from './audio/musicChoice'
import { CAR_H } from './core/constants'
import { startLoop } from './core/loop'
import { lerp } from './core/math'
import { createInput } from './input/input'
import type { Game } from './logic/game'
import { createRenderer, drawWorld, present } from './render/renderer'
import { makeApp, notify, updateApp, type App } from './state/machine'
import { loadHiScore, saveHiScore } from './state/storage'
import { drawHud, drawNotice, drawPopups } from './ui/hud'
import { drawGameOver, drawLevelClear, drawPaused, drawTitle } from './ui/screens'

function safeStorage(): KeyValueStore | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function wantedMusic(app: App): MusicName {
  if (app.screen === 'title') return 'title'
  if (app.screen === 'playing' && app.game?.phase === 'play') return 'theme'
  return null
}

/** A car moving within about a floor of the agent makes the shaft hum. */
function humNearby(g: Game): boolean {
  const py = g.player.body.y
  return g.cars.some((c) => c.target !== null && Math.abs(c.y + CAR_H / 2 - py) < CAR_H * 1.2)
}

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
  const store = safeStorage()
  let choice: MusicChoice = initialChoice(store)
  app.musicHint = musicHint(choice)
  let lastScreen = app.screen

  // Custom music: a hidden file picker. The file never leaves the machine.
  const picker = document.createElement('input')
  picker.type = 'file'
  picker.accept = 'audio/*'
  picker.style.display = 'none'
  document.body.appendChild(picker)
  picker.addEventListener('change', () => {
    const file = picker.files?.[0]
    picker.value = ''
    screen.focus()
    if (!file) return
    void audio.loadCustom(file).then((ok) => {
      choice = ok ? customLoaded(choice, file.name, store) : customFailed(choice)
      audio.setUseCustom(choice.useCustom)
      app.musicHint = musicHint(choice)
      notify(app, ok ? 'NOW PLAYING YOUR MUSIC' : failureMessage(file.name))
    })
  })
  window.addEventListener('keydown', (e) => {
    if (e.repeat || (app.screen !== 'title' && app.screen !== 'paused')) return
    if (e.code === 'KeyL') {
      audio.unlock()
      picker.click() // must run inside the key event for the browser to allow it
    } else if (e.code === 'KeyK') {
      choice = useBuiltIn(choice)
      audio.setUseCustom(false)
      notify(app, 'BUILT-IN MUSIC')
    }
  })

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
      audio.setMusic(wantedMusic(app))
      audio.setHum(app.screen === 'playing' && app.game !== null && humNearby(app.game))
      audio.pump()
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
        if (app.screen === 'paused') drawPaused(ctx, audio.isMuted(), app.musicHint)
        if (app.screen === 'levelClear') drawLevelClear(ctx, app)
        if (app.screen === 'gameOver') drawGameOver(ctx, app)
      }
      drawNotice(ctx, app.notice)
      present(renderer, screen)
    },
  })
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
else boot()
