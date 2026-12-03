// Pure state for the "load your own music" option. The decoded audio itself
// lives only in memory; storage just remembers that a custom track was used.

export interface MusicChoice {
  customLoaded: boolean
  customName: string | null
  usedBefore: boolean
  useCustom: boolean
}

export const MUSIC_CHOICE_KEY = 'thirty-down.custom-music-used'

export interface KeyValueStore {
  getItem: (k: string) => string | null
  setItem: (k: string, v: string) => void
}

export function initialChoice(store: KeyValueStore | null): MusicChoice {
  let used = false
  try {
    used = store?.getItem(MUSIC_CHOICE_KEY) === '1'
  } catch {
    used = false
  }
  return { customLoaded: false, customName: null, usedBefore: used, useCustom: false }
}

export function customLoaded(
  _state: MusicChoice,
  name: string,
  store: KeyValueStore | null,
): MusicChoice {
  try {
    store?.setItem(MUSIC_CHOICE_KEY, '1')
  } catch {
    // storage blocked: the hint just will not remember next time
  }
  return { customLoaded: true, customName: name, usedBefore: true, useCustom: true }
}

/** Decoding failed: fall back to the built-in loop (a previously loaded track stays reselectable). */
export function customFailed(state: MusicChoice): MusicChoice {
  return { ...state, useCustom: false }
}

export function useBuiltIn(state: MusicChoice): MusicChoice {
  return { ...state, useCustom: false }
}

/** Re-select a track that is already loaded this session. */
export function useLoaded(state: MusicChoice): MusicChoice {
  return { ...state, useCustom: state.customLoaded }
}

export function musicHint(state: MusicChoice): string {
  return state.usedBefore || state.customLoaded
    ? 'L: CHANGE MUSIC  K: BUILT-IN MUSIC'
    : 'L: LOAD YOUR OWN MUSIC'
}

export function failureMessage(fileName: string): string {
  const short = fileName.length > 18 ? `${fileName.slice(0, 15)}...` : fileName
  return `CAN'T PLAY ${short.toUpperCase()}: BUILT-IN MUSIC`
}
