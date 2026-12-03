const KEY = 'thirty-down.hiscore'

export function loadHiScore(): number {
  try {
    const v = Number(globalThis.localStorage?.getItem(KEY) ?? 0)
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0
  } catch {
    return 0
  }
}

export function saveHiScore(score: number): void {
  try {
    globalThis.localStorage?.setItem(KEY, String(Math.floor(score)))
  } catch {
    // storage blocked (private mode, file:// policy): keep playing without it
  }
}
