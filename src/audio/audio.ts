import type { GameEventType } from '../logic/state'
import { BASS, LEAD, TEMPO_BPM, midiToHz } from './tune'

export type Sfx = GameEventType | 'start' | 'pause' | 'gameOver'

export interface AudioSystem {
  unlock: () => void
  play: (sfx: Sfx) => void
  setMusic: (on: boolean) => void
  toggleMute: () => boolean
  isMuted: () => boolean
}

type Ctor = typeof AudioContext

interface Engine {
  ctx: AudioContext
  master: GainNode
  sfx: GainNode
  music: GainNode
  noise: AudioBuffer
}

export function createAudio(): AudioSystem {
  let eng: Engine | null = null
  let muted = false
  let musicOn = false
  let step = 0
  let nextTime = 0
  let timer: ReturnType<typeof setInterval> | null = null

  const init = (): Engine | null => {
    if (eng) return eng
    const w = window as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor }
    const C = w.AudioContext ?? w.webkitAudioContext
    if (!C) return null
    try {
      const ctx = new C()
      const master = ctx.createGain()
      master.gain.value = muted ? 0 : 0.5
      master.connect(ctx.destination)
      const sfx = ctx.createGain()
      sfx.gain.value = 0.9
      sfx.connect(master)
      const music = ctx.createGain()
      music.gain.value = 0.38
      music.connect(master)
      const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = noise.getChannelData(0)
      let seed = 12345
      for (let i = 0; i < data.length; i++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff
        data[i] = (seed / 0x7fffffff) * 2 - 1
      }
      eng = { ctx, master, sfx, music, noise }
      return eng
    } catch {
      return null
    }
  }

  const tone = (
    e: Engine,
    out: AudioNode,
    type: OscillatorType,
    f0: number,
    f1: number,
    t: number,
    dur: number,
    vol: number,
  ) => {
    const o = e.ctx.createOscillator()
    const g = e.ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(f0, t)
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g)
    g.connect(out)
    o.start(t)
    o.stop(t + dur + 0.02)
  }

  const noise = (
    e: Engine,
    out: AudioNode,
    t: number,
    dur: number,
    vol: number,
    filter: BiquadFilterType,
    freq: number,
  ) => {
    const src = e.ctx.createBufferSource()
    src.buffer = e.noise
    const f = e.ctx.createBiquadFilter()
    f.type = filter
    f.frequency.value = freq
    const g = e.ctx.createGain()
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f)
    f.connect(g)
    g.connect(out)
    src.start(t, Math.random() * 0.5)
    src.stop(t + dur + 0.02)
  }

  const arp = (
    e: Engine,
    notes: number[],
    t: number,
    gap: number,
    type: OscillatorType,
    vol: number,
  ) => {
    notes.forEach((n, i) => tone(e, e.sfx, type, n, n, t + i * gap, gap * 1.4, vol))
  }

  const scheduleMusic = () => {
    const e = eng
    if (!e || !musicOn) return
    const eighth = 60 / TEMPO_BPM / 2
    while (nextTime < e.ctx.currentTime + 0.15) {
      const i = step % BASS.length
      const b = BASS[i] ?? 0
      const l = LEAD[i] ?? 0
      if (b) tone(e, e.music, 'triangle', midiToHz(b), midiToHz(b), nextTime, eighth * 0.9, 0.5)
      if (l) tone(e, e.music, 'square', midiToHz(l), midiToHz(l), nextTime, eighth * 0.75, 0.09)
      if (i % 2 === 1) noise(e, e.music, nextTime, 0.03, 0.12, 'highpass', 7000)
      if (i % 8 === 0 || i % 8 === 5) tone(e, e.music, 'sine', 110, 40, nextTime, 0.12, 0.5)
      nextTime += eighth
      step++
    }
  }

  return {
    unlock() {
      const e = init()
      if (e && e.ctx.state === 'suspended') void e.ctx.resume()
    },
    play(sfx) {
      const e = eng
      if (!e || muted) return
      const t = e.ctx.currentTime + 0.005
      switch (sfx) {
        case 'shoot':
          tone(e, e.sfx, 'square', 980, 420, t, 0.07, 0.12)
          break
        case 'enemyShoot':
          tone(e, e.sfx, 'sawtooth', 320, 110, t, 0.12, 0.1)
          noise(e, e.sfx, t, 0.06, 0.15, 'bandpass', 1800)
          break
        case 'jump':
          tone(e, e.sfx, 'square', 260, 620, t, 0.1, 0.06)
          break
        case 'kick':
          noise(e, e.sfx, t, 0.09, 0.4, 'lowpass', 1400)
          tone(e, e.sfx, 'square', 220, 70, t, 0.12, 0.12)
          break
        case 'enemyDown':
          tone(e, e.sfx, 'square', 640, 140, t, 0.22, 0.1)
          break
        case 'playerDown':
          tone(e, e.sfx, 'triangle', 760, 70, t, 0.9, 0.3)
          noise(e, e.sfx, t, 0.3, 0.25, 'lowpass', 900)
          break
        case 'crush':
          noise(e, e.sfx, t, 0.3, 0.5, 'lowpass', 500)
          tone(e, e.sfx, 'sine', 130, 35, t, 0.3, 0.4)
          break
        case 'item':
          arp(e, [660, 880, 1320], t, 0.06, 'square', 0.09)
          break
        case 'allItems':
          arp(e, [523, 659, 784, 1046, 1318], t, 0.07, 'square', 0.09)
          break
        case 'door':
          tone(e, e.sfx, 'triangle', 170, 240, t, 0.14, 0.18)
          break
        case 'lamp':
          noise(e, e.sfx, t, 0.18, 0.3, 'highpass', 3000)
          tone(e, e.sfx, 'square', 1300, 180, t, 0.12, 0.06)
          break
        case 'ding':
          tone(e, e.sfx, 'sine', 1319, 1319, t, 0.35, 0.18)
          tone(e, e.sfx, 'sine', 988, 988, t + 0.12, 0.4, 0.15)
          break
        case 'clear':
          arp(e, [523, 659, 784, 1046, 784, 1046, 1318], t, 0.11, 'square', 0.1)
          break
        case 'locked':
          tone(e, e.sfx, 'square', 200, 200, t, 0.08, 0.1)
          tone(e, e.sfx, 'square', 150, 150, t + 0.12, 0.12, 0.1)
          break
        case 'extraLife':
          arp(e, [784, 988, 1175, 1568], t, 0.05, 'triangle', 0.2)
          break
        case 'start':
          arp(e, [294, 440, 587], t, 0.08, 'square', 0.1)
          break
        case 'pause':
          tone(e, e.sfx, 'triangle', 600, 600, t, 0.08, 0.15)
          break
        case 'gameOver':
          arp(e, [392, 330, 262, 196], t, 0.28, 'triangle', 0.25)
          break
      }
    },
    setMusic(on) {
      if (on === musicOn) return
      musicOn = on
      const e = eng
      if (on && e) {
        step = 0
        nextTime = e.ctx.currentTime + 0.05
        scheduleMusic()
        if (!timer) timer = setInterval(scheduleMusic, 25)
      } else if (!on && timer) {
        clearInterval(timer)
        timer = null
      }
    },
    toggleMute() {
      muted = !muted
      const e = eng
      if (e) e.master.gain.setTargetAtTime(muted ? 0 : 0.5, e.ctx.currentTime, 0.02)
      return muted
    },
    isMuted() {
      return muted
    },
  }
}
