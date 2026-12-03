// Public audio API used by main.ts: chip SFX + music, mute, elevator hum and
// an optional user-supplied music file that loops in place of the theme.
import { SoundEngine, type MusicName } from './engine'
import { createOutput, type Output } from './output'
import type { SfxName } from './sfx'

export type { MusicName } from './engine'
export type { SfxName } from './sfx'

export interface AudioSystem {
  unlock: () => void
  play: (sfx: SfxName) => void
  setMusic: (name: MusicName) => void
  setHum: (on: boolean) => void
  pump: () => void
  toggleMute: () => boolean
  isMuted: () => boolean
  /** Decode a local file and loop it instead of the built-in theme. */
  loadCustom: (file: File) => Promise<boolean>
  setUseCustom: (on: boolean) => void
}

type Ctor = typeof AudioContext

interface Rig {
  ctx: AudioContext
  master: GainNode
  custom: GainNode
  engine: SoundEngine
  out: Output
}

export function createAudio(): AudioSystem {
  let rig: Rig | null = null
  let muted = false
  let music: MusicName = null
  let customBuf: AudioBuffer | null = null
  let useCustom = false
  let customSrc: AudioBufferSourceNode | null = null
  let customStartedAt = 0
  let customOffset = 0

  const init = (): Rig | null => {
    if (rig) return rig
    const w = window as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor }
    const C = w.AudioContext ?? w.webkitAudioContext
    if (!C) return null
    try {
      const ctx = new C()
      const master = ctx.createGain()
      master.gain.value = muted ? 0 : 0.9
      master.connect(ctx.destination)
      const chip = ctx.createGain()
      chip.gain.value = 1
      chip.connect(master)
      const custom = ctx.createGain()
      custom.gain.value = 0.8
      custom.connect(master)
      const engine = new SoundEngine(ctx.sampleRate)
      const out = createOutput(ctx, engine, chip)
      rig = { ctx, master, custom, engine, out }
      setInterval(() => rig?.out.pump(), 15)
      applyMusic()
      return rig
    } catch {
      return null
    }
  }

  const stopCustom = () => {
    if (!customSrc || !rig) return
    customOffset += rig.ctx.currentTime - customStartedAt
    try {
      customSrc.stop()
    } catch {
      // already stopped
    }
    customSrc.disconnect()
    customSrc = null
  }

  const startCustom = () => {
    if (!rig || !customBuf || customSrc) return
    const src = rig.ctx.createBufferSource()
    src.buffer = customBuf
    src.loop = true
    src.connect(rig.custom)
    const at = customOffset % customBuf.duration
    src.start(0, at)
    customStartedAt = rig.ctx.currentTime
    customSrc = src
  }

  const applyMusic = () => {
    if (!rig) return
    const custom = useCustom && customBuf !== null && music !== null
    // the title keeps its chip intro even with a custom track loaded
    rig.engine.setMusic(custom ? null : music)
    if (custom) startCustom()
    else stopCustom()
  }

  return {
    unlock() {
      const r = init()
      if (r && r.ctx.state === 'suspended') void r.ctx.resume()
    },
    play(sfx) {
      rig?.engine.trigger(sfx)
    },
    setMusic(name) {
      if (name === music) return
      music = name
      applyMusic()
    },
    setHum(on) {
      rig?.engine.setHum(on)
    },
    pump() {
      if (!rig) return
      rig.out.pump()
      // custom music ducks under effects like the chip music does
      const t = rig.ctx.currentTime
      rig.custom.gain.setTargetAtTime(rig.engine.sfxActive() ? 0.3 : 0.8, t, 0.03)
    },
    toggleMute() {
      muted = !muted
      if (rig) rig.master.gain.setTargetAtTime(muted ? 0 : 0.9, rig.ctx.currentTime, 0.015)
      return muted
    },
    isMuted() {
      return muted
    },
    loadCustom(file) {
      const r = init()
      if (!r) return Promise.resolve(false)
      return file
        .arrayBuffer()
        .then(
          (data) =>
            new Promise<AudioBuffer>((resolve, reject) => {
              // callback form for older Safari
              const p = r.ctx.decodeAudioData(data, resolve, reject)
              if (p && typeof p.catch === 'function') p.catch(reject)
            }),
        )
        .then((buf) => {
          stopCustom()
          customBuf = buf
          customOffset = 0
          useCustom = true
          applyMusic()
          return true
        })
        .catch(() => {
          useCustom = false
          applyMusic()
          return false
        })
    },
    setUseCustom(on) {
      useCustom = on && customBuf !== null
      applyMusic()
    },
  }
}
