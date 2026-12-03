import { describe, expect, it } from 'vitest'
import {
  MUSIC_CHOICE_KEY,
  customFailed,
  customLoaded,
  failureMessage,
  initialChoice,
  musicHint,
  useBuiltIn,
  useLoaded,
  type KeyValueStore,
} from '../src/audio/musicChoice'

function memStore(
  init: Record<string, string> = {},
): KeyValueStore & { data: Record<string, string> } {
  const data = { ...init }
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) }
}

const broken: KeyValueStore = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

describe('custom music choice', () => {
  it('starts on the built-in music with a load hint', () => {
    const s = initialChoice(memStore())
    expect(s.useCustom).toBe(false)
    expect(musicHint(s)).toBe('L: LOAD YOUR OWN MUSIC')
  })

  it('remembers that a custom track was used, but not the track', () => {
    const store = memStore()
    const s = customLoaded(initialChoice(store), 'mix.mp3', store)
    expect(s.useCustom).toBe(true)
    expect(store.data[MUSIC_CHOICE_KEY]).toBe('1')
    expect(Object.values(store.data).join()).not.toContain('mix.mp3')
    const next = initialChoice(store)
    expect(next.customLoaded).toBe(false)
    expect(musicHint(next)).toBe('L: CHANGE MUSIC  K: BUILT-IN MUSIC')
  })

  it('K reverts to the built-in loop and the loaded track can be reselected', () => {
    const store = memStore()
    const s = useBuiltIn(customLoaded(initialChoice(store), 'a.ogg', store))
    expect(s.useCustom).toBe(false)
    expect(useLoaded(s).useCustom).toBe(true)
    expect(useLoaded(initialChoice(store)).useCustom).toBe(false)
  })

  it('falls back to built-in music when decoding fails', () => {
    const s = customFailed(initialChoice(memStore()))
    expect(s.useCustom).toBe(false)
    expect(failureMessage('a-very-long-file-name.wav')).toContain('BUILT-IN')
  })

  it('falls back to built-in even if an earlier custom track was playing', () => {
    const store = memStore()
    const s = customFailed(customLoaded(initialChoice(store), 'good.mp3', store))
    expect(s.useCustom).toBe(false)
    expect(useLoaded(s).useCustom).toBe(true)
  })

  it('survives blocked storage', () => {
    const s = initialChoice(broken)
    expect(s.usedBefore).toBe(false)
    expect(() => customLoaded(s, 'x.mp3', broken)).not.toThrow()
    expect(initialChoice(null).usedBefore).toBe(false)
  })
})
