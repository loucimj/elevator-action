export type Action =
  'left' | 'right' | 'up' | 'down' | 'jump' | 'shoot' | 'pause' | 'mute' | 'start'

export interface InputSnapshot {
  held: Record<Action, boolean>
  pressed: Record<Action, boolean>
}

const ACTIONS: Action[] = ['left', 'right', 'up', 'down', 'jump', 'shoot', 'pause', 'mute', 'start']

const KEY_MAP: Record<string, Action> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  KeyZ: 'jump',
  Space: 'jump',
  KeyX: 'shoot',
  KeyP: 'pause',
  KeyM: 'mute',
  Enter: 'start',
  NumpadEnter: 'start',
}

// Standard gamepad mapping: 0 A, 1 B, 2 X, 3 Y, 8 select, 9 start, 12-15 d-pad
const PAD_BUTTONS: [number, Action][] = [
  [0, 'jump'],
  [1, 'shoot'],
  [2, 'shoot'],
  [3, 'jump'],
  [8, 'mute'],
  [9, 'pause'],
  [12, 'up'],
  [13, 'down'],
  [14, 'left'],
  [15, 'right'],
]

export function emptyActions(): Record<Action, boolean> {
  const r = {} as Record<Action, boolean>
  for (const a of ACTIONS) r[a] = false
  return r
}

export function emptySnapshot(): InputSnapshot {
  return { held: emptyActions(), pressed: emptyActions() }
}

export interface Input {
  poll: () => InputSnapshot
  anyActivity: () => boolean
  dispose: () => void
}

export function createInput(target: Window): Input {
  const keysHeld = emptyActions()
  const taps = emptyActions()
  let prevPad = emptyActions()
  let activity = false

  const onDown = (e: KeyboardEvent) => {
    const a = KEY_MAP[e.code]
    if (!a) return
    e.preventDefault()
    activity = true
    if (!e.repeat) taps[a] = true
    keysHeld[a] = true
  }
  const onUp = (e: KeyboardEvent) => {
    const a = KEY_MAP[e.code]
    if (!a) return
    e.preventDefault()
    keysHeld[a] = false
  }
  const onBlur = () => {
    for (const a of ACTIONS) keysHeld[a] = false
  }
  target.addEventListener('keydown', onDown)
  target.addEventListener('keyup', onUp)
  target.addEventListener('blur', onBlur)

  const readPad = (): Record<Action, boolean> => {
    const r = emptyActions()
    const pads =
      typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []
    for (const pad of pads) {
      if (!pad || !pad.connected) continue
      for (const [i, a] of PAD_BUTTONS) {
        if (pad.buttons[i]?.pressed) r[a] = true
      }
      const ax = pad.axes[0] ?? 0
      const ay = pad.axes[1] ?? 0
      if (ax < -0.5) r.left = true
      if (ax > 0.5) r.right = true
      if (ay < -0.5) r.up = true
      if (ay > 0.5) r.down = true
      if (pad.buttons[9]?.pressed) r.start = true
    }
    return r
  }

  return {
    poll() {
      const pad = readPad()
      const snap = emptySnapshot()
      for (const a of ACTIONS) {
        snap.held[a] = keysHeld[a] || pad[a] || taps[a]
        snap.pressed[a] = taps[a] || (pad[a] && !prevPad[a])
        if (pad[a]) activity = true
        taps[a] = false
      }
      prevPad = pad
      return snap
    },
    anyActivity() {
      const a = activity
      activity = false
      return a
    },
    dispose() {
      target.removeEventListener('keydown', onDown)
      target.removeEventListener('keyup', onUp)
      target.removeEventListener('blur', onBlur)
    },
  }
}
