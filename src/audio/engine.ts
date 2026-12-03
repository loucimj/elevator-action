// The sound driver: runs at 60 Hz in audio time, mixes music and effects onto
// the chip's voices, and renders PCM. Pure TypeScript, usable offline.
import { INTRO, THEME, musicFrame, seqPos, type Song } from './music'
import { Psg } from './psg'
import { SFX, type Frame, type SfxName, type Voice } from './sfx'

export const DRIVER_HZ = 60
const DUCK = 4

export type MusicName = 'theme' | 'title' | null

interface Playing {
  name: SfxName
  priority: number
  frames: Frame[]
  tick: number
}

export class SoundEngine {
  readonly psg: Psg
  readonly sampleRate: number
  private toNextTick: number
  private readonly samplesPerTick: number
  private music: { queue: Song[]; tick: number } | null
  private musicName: MusicName
  private voices: Record<Voice, Playing | null>
  private hum: boolean
  private humTick: number
  ticks: number
  musicEnabled: boolean

  constructor(sampleRate: number) {
    this.sampleRate = sampleRate
    this.psg = new Psg(sampleRate)
    this.samplesPerTick = sampleRate / DRIVER_HZ
    this.toNextTick = 0
    this.music = null
    this.musicName = null
    this.voices = { a: null, b: null, n: null }
    this.hum = false
    this.humTick = 0
    this.ticks = 0
    this.musicEnabled = true
  }

  /** Start an effect; it takes each voice it needs unless a higher-priority effect holds it. */
  trigger(name: SfxName): void {
    const def = SFX[name]
    for (const v of ['a', 'b', 'n'] as Voice[]) {
      const frames = def.tracks[v]
      if (!frames) continue
      const cur = this.voices[v]
      if (cur && cur.priority > def.priority) continue
      this.voices[v] = { name, priority: def.priority, frames, tick: 0 }
    }
  }

  setMusic(name: MusicName): void {
    if (name === this.musicName) return
    this.musicName = name
    if (name === null) this.music = null
    else this.music = { queue: name === 'title' ? [INTRO, THEME] : [THEME], tick: 0 }
  }

  currentMusic(): MusicName {
    return this.musicName
  }

  setHum(on: boolean): void {
    this.hum = on
  }

  /** Any effect sounding right now (music ducks under it). */
  sfxActive(): boolean {
    return this.voices.a !== null || this.voices.b !== null || this.voices.n !== null
  }

  /** One 60 Hz driver step: compute every register for the next tick. */
  tick(): void {
    this.ticks++
    const psg = this.psg
    const ducking = this.sfxActive()
    // music
    let m = { a: { period: 0, vol: 0 }, b: { period: 0, vol: 0 }, n: { period: 0, vol: 0 } }
    if (this.music && this.musicEnabled) {
      const song = this.music.queue[0]
      if (song) {
        if (seqPos(song, this.music.tick).ended && this.music.queue.length > 1) {
          this.music.queue.shift()
          this.music.tick = 0
        }
        const cur = this.music.queue[0] as Song
        m = musicFrame(cur, this.music.tick)
        this.music.tick++
      }
    }
    const duck = (v: number) => (ducking ? Math.max(0, v - DUCK) : v)
    psg.tones[0] = { period: m.a.period, vol: duck(m.a.vol) }
    psg.tones[1] = { period: m.b.period, vol: duck(m.b.vol) }
    psg.noise.period = m.n.period
    psg.noise.vol = duck(m.n.vol)
    psg.tones[2] = { period: 0, vol: 0 }

    // elevator hum: a low, wobbling buzz on the effects voice when it is free
    if (this.hum) {
      this.humTick++
      const wob = this.humTick % 8 < 4 ? 0 : 40
      psg.tones[2] = { period: 1700 + wob, vol: 5 }
    } else this.humTick = 0

    // effects override music voices
    for (const v of ['a', 'b', 'n'] as Voice[]) {
      const p = this.voices[v]
      if (!p) continue
      const f = p.frames[p.tick]
      if (!f) {
        this.voices[v] = null
        continue
      }
      if (v === 'a') psg.tones[2] = { period: f.period, vol: f.vol }
      else if (v === 'b') psg.tones[1] = { period: f.period, vol: f.vol }
      else if (f.period > 0 || f.vol > 0) {
        psg.noise.period = f.period
        psg.noise.vol = f.vol
      }
      p.tick++
    }
  }

  /** Fill `out` with mono samples, ticking the driver every 1/60 s of audio. */
  render(out: Float32Array, gain = 1): void {
    let i = 0
    while (i < out.length) {
      if (this.toNextTick <= 0) {
        this.tick()
        this.toNextTick += this.samplesPerTick
      }
      const n = Math.min(out.length - i, Math.ceil(this.toNextTick))
      this.psg.render(out, i, n, gain)
      i += n
      this.toNextTick -= n
    }
  }
}
