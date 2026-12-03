import { describe, expect, it } from 'vitest'
import { SoundEngine } from '../src/audio/engine'
import { decay, envLevel, sustainDecay } from '../src/audio/envelope'
import { INTRO, THEME, musicFrame, seqPos, songTicks } from '../src/audio/music'
import {
  MAX_TONE_PERIOD,
  PSG_CLOCK,
  Psg,
  VOLUME_TABLE,
  lfsrSequence,
  lfsrStep,
  midiHz,
  periodHz,
  quantizeHz,
  tonePeriod,
} from '../src/audio/psg'
import { SFX, sfxLength } from '../src/audio/sfx'

describe('pitch quantisation', () => {
  it('derives integer periods from the 1.79 MHz clock', () => {
    expect(tonePeriod(440)).toBe(Math.round(PSG_CLOCK / (16 * 440)))
    expect(Number.isInteger(tonePeriod(123.4))).toBe(true)
  })

  it('produces slightly-off chip tuning, within a few cents', () => {
    for (let n = 40; n <= 96; n++) {
      const want = midiHz(n)
      const got = quantizeHz(want)
      const cents = 1200 * Math.log2(got / want)
      expect(Math.abs(cents)).toBeLessThan(n > 84 ? 25 : 8)
    }
    expect(quantizeHz(440)).not.toBe(440)
  })

  it('clamps to the 12-bit period range', () => {
    expect(tonePeriod(1)).toBe(MAX_TONE_PERIOD)
    expect(tonePeriod(1e9)).toBe(1)
    expect(periodHz(tonePeriod(1000))).toBeCloseTo(PSG_CLOCK / (16 * tonePeriod(1000)))
  })
})

describe('volume and envelopes', () => {
  it('has 16 log-spaced levels with 0 silent', () => {
    expect(VOLUME_TABLE).toHaveLength(16)
    expect(VOLUME_TABLE[0]).toBe(0)
    expect(VOLUME_TABLE[15]).toBe(1)
    for (let v = 2; v < 16; v++) {
      expect((VOLUME_TABLE[v] as number) / (VOLUME_TABLE[v - 1] as number)).toBeCloseTo(
        Math.pow(10, 2 / 20),
      )
    }
  })

  it('steps a decay one 4-bit level per hold period at 60 Hz', () => {
    const env = decay(15, 2)
    expect(env).toHaveLength(32)
    expect(envLevel(env, 0)).toBe(15)
    expect(envLevel(env, 1)).toBe(15)
    expect(envLevel(env, 2)).toBe(14)
    expect(envLevel(env, 31)).toBe(0)
    expect(envLevel(env, 500)).toBe(0)
    expect(envLevel(env, -1)).toBe(0)
  })

  it('sustains before decaying', () => {
    const env = sustainDecay(10, 3)
    expect(env.slice(0, 4)).toEqual([10, 10, 10, 9])
  })
})

describe('LFSR noise', () => {
  it('is a deterministic 17-bit shift register', () => {
    expect(lfsrSequence(8)).toEqual(lfsrSequence(8))
    expect(lfsrStep(1)).toBe(0x10000)
    let s = 1
    for (let i = 0; i < 1000; i++) {
      s = lfsrStep(s)
      expect(s).toBeGreaterThan(0)
      expect(s).toBeLessThan(1 << 17)
    }
  })

  it('looks like noise: balanced bits and a long period', () => {
    const seq = lfsrSequence(20000)
    const ones = seq.reduce((a, b) => a + b, 0)
    expect(ones / seq.length).toBeGreaterThan(0.45)
    expect(ones / seq.length).toBeLessThan(0.55)
    const head = seq.slice(0, 64).join('')
    expect(seq.slice(64, 20000).join('').includes(head)).toBe(false)
  })
})

describe('sequencer timing', () => {
  it('triggers a row every `speed` ticks', () => {
    expect(seqPos(THEME, 0)).toMatchObject({ row: 0, rowTick: 0, trigger: true })
    expect(seqPos(THEME, THEME.speed - 1)).toMatchObject({ row: 0, trigger: false })
    expect(seqPos(THEME, THEME.speed)).toMatchObject({ row: 1, rowTick: 0, trigger: true })
    expect(seqPos(THEME, THEME.speed * 5 + 3)).toMatchObject({ row: 5, rowTick: 3 })
  })

  it('loops the theme and ends the intro', () => {
    expect(seqPos(THEME, songTicks(THEME))).toMatchObject({ row: 0, trigger: true, ended: false })
    expect(seqPos(INTRO, songTicks(INTRO)).ended).toBe(true)
  })

  it('puts the lead on voice A and bass on voice B at chip periods', () => {
    const f = musicFrame(THEME, 0)
    expect(f.a.period).toBe(tonePeriod(midiHz(THEME.lead[0] as number)))
    expect(f.b.period).toBe(tonePeriod(midiHz(THEME.bass[0] as number)))
    expect(f.a.vol).toBeGreaterThan(0)
    expect(f.n.vol).toBeGreaterThan(0) // kick on the downbeat
  })

  it('holds notes marked -1 with a continuing envelope', () => {
    const start = musicFrame(INTRO, 0)
    const held = musicFrame(INTRO, INTRO.speed) // row 1 is a hold
    expect(held.a.period).toBe(start.a.period)
    expect(held.a.vol).toBeLessThanOrEqual(start.a.vol)
  })
})

describe('sound driver', () => {
  it('ticks 60 times per second of rendered audio', () => {
    const e = new SoundEngine(48000)
    e.render(new Float32Array(48000))
    expect(e.ticks).toBe(60)
    e.render(new Float32Array(24000))
    expect(e.ticks).toBe(90)
  })

  it('renders sound for an effect and silence without one', () => {
    const quiet = new SoundEngine(44100)
    const buf = new Float32Array(4410)
    quiet.render(buf)
    expect(Math.max(...buf.map(Math.abs))).toBe(0)
    const loud = new SoundEngine(44100)
    loud.trigger('shoot')
    loud.render(buf)
    expect(Math.max(...buf.map(Math.abs))).toBeGreaterThan(0.05)
    for (const x of buf) expect(Math.abs(x)).toBeLessThanOrEqual(1)
  })

  it('ducks the music while an effect plays', () => {
    const e = new SoundEngine(44100)
    e.setMusic('theme')
    e.tick()
    const plain = e.psg.tones[0]?.vol ?? 0
    const e2 = new SoundEngine(44100)
    e2.setMusic('theme')
    e2.trigger('item')
    e2.tick()
    expect(e2.psg.tones[0]?.vol ?? 0).toBeLessThan(plain)
  })

  it('lets higher-priority effects take a voice but not lower ones', () => {
    const e = new SoundEngine(44100)
    e.trigger('playerDown')
    e.trigger('jump')
    e.tick()
    const deathA = e.psg.tones[2]?.period
    const e2 = new SoundEngine(44100)
    e2.trigger('playerDown')
    e2.tick()
    expect(deathA).toBe(e2.psg.tones[2]?.period)
  })

  it('has every effect short and within chip ranges', () => {
    for (const def of Object.values(SFX)) {
      expect(sfxLength(def)).toBeGreaterThan(0)
      expect(sfxLength(def)).toBeLessThan(200)
      for (const frames of Object.values(def.tracks)) {
        for (const f of frames ?? []) {
          expect(f.vol).toBeGreaterThanOrEqual(0)
          expect(f.vol).toBeLessThanOrEqual(15)
          expect(f.period).toBeGreaterThanOrEqual(0)
          expect(f.period).toBeLessThanOrEqual(MAX_TONE_PERIOD + 50)
        }
      }
    }
  })

  it('ramps amplitude instead of jumping (no clicks)', () => {
    const p = new Psg(44100)
    p.tones[0] = { period: tonePeriod(220), vol: 15 }
    const buf = new Float32Array(64)
    p.render(buf, 0, 64)
    expect(Math.abs(buf[0] as number)).toBeLessThan(0.05)
  })
})
