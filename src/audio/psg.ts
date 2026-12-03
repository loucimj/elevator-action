// A small software model of an early-80s arcade sound chip (AY-3-8910 style):
// three square-wave tone channels and one LFSR noise channel, 4-bit
// logarithmic volume, pitches quantised to clock / (16 * integer period).
// Pure: no Web Audio, so it runs in tests and in Node for offline renders.

export const PSG_CLOCK = 1_789_772.5
export const MAX_TONE_PERIOD = 4095
export const MAX_NOISE_PERIOD = 31

/** Integer 12-bit tone period the chip would use for a requested pitch. */
export function tonePeriod(hz: number): number {
  if (hz <= 0) return MAX_TONE_PERIOD
  return Math.max(1, Math.min(MAX_TONE_PERIOD, Math.round(PSG_CLOCK / (16 * hz))))
}

/** Frequency actually produced by a tone period. */
export function periodHz(period: number): number {
  return PSG_CLOCK / (16 * Math.max(1, period))
}

/** Snap a frequency to the nearest pitch the chip can make. */
export function quantizeHz(hz: number): number {
  return periodHz(tonePeriod(hz))
}

export function midiHz(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12)
}

/** Noise shift rate for a 5-bit noise period. */
export function noiseRateHz(period: number): number {
  return PSG_CLOCK / (16 * Math.max(1, Math.min(MAX_NOISE_PERIOD, Math.round(period))))
}

/** 4-bit volume to linear amplitude, roughly 2 dB per step; 0 is silent. */
export const VOLUME_TABLE: readonly number[] = Array.from({ length: 16 }, (_, v) =>
  v === 0 ? 0 : Math.pow(10, (-(15 - v) * 2) / 20),
)

/** 17-bit Galois-free LFSR as on the AY: feedback = bit0 XOR bit3. */
export function lfsrStep(state: number): number {
  const bit = (state ^ (state >> 3)) & 1
  return (state >> 1) | (bit << 16)
}

export function lfsrSequence(count: number, seed = 1): number[] {
  const out: number[] = []
  let s = seed
  for (let i = 0; i < count; i++) {
    out.push(s & 1)
    s = lfsrStep(s)
  }
  return out
}

export interface ToneRegs {
  period: number // 0 = off
  vol: number // 0..15
}

export interface NoiseRegs {
  period: number // 0 = off, else 1..31
  vol: number
}

const RAMP_SAMPLES = 48

/**
 * Sample-level chip model. Register changes are applied by the driver once per
 * 60 Hz tick; amplitudes glide over a few samples so steps never click.
 */
export class Psg {
  readonly sampleRate: number
  readonly tones: ToneRegs[]
  readonly noise: NoiseRegs
  private phase: number[]
  private amp: number[]
  private noisePhase: number
  private lfsr: number
  private lp: number
  private readonly lpA: number

  constructor(sampleRate: number, lowpassHz = 8000) {
    this.sampleRate = sampleRate
    this.tones = [
      { period: 0, vol: 0 },
      { period: 0, vol: 0 },
      { period: 0, vol: 0 },
    ]
    this.noise = { period: 0, vol: 0 }
    this.phase = [0, 0, 0]
    this.amp = [0, 0, 0, 0]
    this.noisePhase = 0
    this.lfsr = 1
    this.lp = 0
    this.lpA = 1 - Math.exp((-2 * Math.PI * lowpassHz) / sampleRate)
  }

  render(out: Float32Array, offset: number, count: number, gain = 1): void {
    const sr = this.sampleRate
    const step = 1 / RAMP_SAMPLES
    for (let i = 0; i < count; i++) {
      let mix = 0
      for (let c = 0; c < 3; c++) {
        const t = this.tones[c] as ToneRegs
        const target = t.period > 0 ? (VOLUME_TABLE[t.vol] ?? 0) : 0
        const a = this.amp[c] as number
        const na = a < target ? Math.min(target, a + step) : Math.max(target, a - step)
        this.amp[c] = na
        if (t.period > 0) {
          const p = (this.phase[c] as number) + periodHz(t.period) / sr
          this.phase[c] = p - Math.floor(p)
        }
        mix += ((this.phase[c] as number) < 0.5 ? 1 : -1) * na
      }
      const n = this.noise
      const nTarget = n.period > 0 ? (VOLUME_TABLE[n.vol] ?? 0) : 0
      const na = this.amp[3] as number
      this.amp[3] = na < nTarget ? Math.min(nTarget, na + step) : Math.max(nTarget, na - step)
      if (n.period > 0) {
        this.noisePhase += noiseRateHz(n.period) / sr
        while (this.noisePhase >= 1) {
          this.noisePhase -= 1
          this.lfsr = lfsrStep(this.lfsr)
        }
      }
      mix += ((this.lfsr & 1) === 1 ? 1 : -1) * (this.amp[3] as number)
      // gentle 8 kHz lowpass and a touch of 8-bit crush
      this.lp += this.lpA * (mix * 0.25 - this.lp)
      out[offset + i] = (Math.round(this.lp * 128) / 128) * gain
    }
  }
}
