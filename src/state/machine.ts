import type { InputSnapshot } from '../input/input'
import { newGame, stepGame, type Game } from '../logic/game'

export type Screen = 'title' | 'playing' | 'paused' | 'levelClear' | 'gameOver'

export interface App {
  screen: Screen
  game: Game | null
  hiScore: number
  timer: number
  seed: number
  bonus: number
  startHi: number
  startFloor: number
  musicHint: string
  notice: { text: string; timer: number } | null
}

export interface AppHooks {
  saveHiScore?: (score: number) => void
}

export function makeApp(hiScore: number, seed: number, startFloor = 0): App {
  return {
    screen: 'title',
    game: null,
    hiScore,
    timer: 0,
    seed,
    bonus: 0,
    startHi: hiScore,
    startFloor,
    musicHint: '',
    notice: null,
  }
}

/** Pure screen state machine: title -> playing <-> paused, levelClear, gameOver. */
/** Short message shown over any screen (e.g. music file problems). */
export function notify(app: App, text: string, ticks = 180): void {
  app.notice = { text, timer: ticks }
}

export function updateApp(app: App, inp: InputSnapshot, hooks: AppHooks = {}): void {
  app.timer++
  if (app.notice && --app.notice.timer <= 0) app.notice = null
  switch (app.screen) {
    case 'title':
      if (inp.pressed.start || (app.timer > 20 && inp.pressed.jump)) {
        app.game = newGame(app.seed, 1, 0, undefined, app.startFloor)
        app.startHi = app.hiScore
        app.screen = 'playing'
        app.timer = 0
      }
      return
    case 'paused':
      if (inp.pressed.pause || inp.pressed.start) {
        app.screen = 'playing'
      }
      return
    case 'playing': {
      const g = app.game
      if (!g) {
        app.screen = 'title'
        return
      }
      if (inp.pressed.pause) {
        app.screen = 'paused'
        return
      }
      stepGame(g, inp)
      if (g.score > app.hiScore) app.hiScore = g.score
      if (g.phase === 'clear') {
        app.bonus = g.building * 1000
        g.score += app.bonus
        if (g.score > app.hiScore) app.hiScore = g.score
        hooks.saveHiScore?.(app.hiScore)
        app.screen = 'levelClear'
        app.timer = 0
      } else if (g.phase === 'over') {
        hooks.saveHiScore?.(app.hiScore)
        app.screen = 'gameOver'
        app.timer = 0
      }
      return
    }
    case 'levelClear': {
      const g = app.game
      if (!g) return
      if (app.timer > 240 || (app.timer > 60 && inp.pressed.start)) {
        app.game = newGame(app.seed, g.building + 1, g.score, g.lives)
        app.screen = 'playing'
        app.timer = 0
      }
      return
    }
    case 'gameOver':
      if (app.timer > 60 && (inp.pressed.start || app.timer > 600)) {
        app.screen = 'title'
        app.game = null
        app.timer = 0
      }
      return
  }
}
