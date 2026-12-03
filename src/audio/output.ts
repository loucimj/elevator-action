// Streams the driver's PCM to the speakers. Preferred path: a tiny AudioWorklet
// FIFO loaded from a data: URL (works from file://); fallback: back-to-back
// AudioBufferSourceNodes. Either way the chip runs on the main thread.
import type { SoundEngine } from './engine'

const LATENCY = 0.05
const CHUNK = 512

const FIFO_SOURCE = `
class TdFifo extends AudioWorkletProcessor {
  constructor() {
    super()
    this.q = []
    this.off = 0
    this.last = 0
    this.port.onmessage = (e) => {
      this.q.push(e.data)
      let total = -this.off
      for (const b of this.q) total += b.length
      while (total > sampleRate * 0.25 && this.q.length > 1) {
        total -= this.q.shift().length - this.off
        this.off = 0
      }
    }
  }
  process(_inputs, outputs) {
    const out = outputs[0][0]
    let i = 0
    while (i < out.length && this.q.length > 0) {
      const b = this.q[0]
      const n = Math.min(out.length - i, b.length - this.off)
      out.set(b.subarray(this.off, this.off + n), i)
      i += n
      this.off += n
      if (this.off >= b.length) {
        this.q.shift()
        this.off = 0
      }
    }
    if (i > 0) this.last = out[i - 1]
    for (; i < out.length; i++) {
      this.last *= 0.97
      out[i] = this.last
    }
    return true
  }
}
registerProcessor('td-fifo', TdFifo)
`

export interface Output {
  pump: () => void
}

export function createOutput(ctx: AudioContext, engine: SoundEngine, dest: AudioNode): Output {
  const sr = ctx.sampleRate
  let mode: 'pending' | 'worklet' | 'buffers' = 'pending'
  let node: AudioWorkletNode | null = null
  let written = 0

  const useBuffers = () => {
    mode = 'buffers'
    written = Math.ceil((ctx.currentTime + LATENCY) * sr)
  }

  try {
    const url = 'data:application/javascript;base64,' + btoa(FIFO_SOURCE)
    ctx.audioWorklet
      .addModule(url)
      .then(() => {
        node = new AudioWorkletNode(ctx, 'td-fifo', {
          numberOfInputs: 0,
          numberOfOutputs: 1,
          outputChannelCount: [1],
        })
        node.connect(dest)
        mode = 'worklet'
        written = Math.ceil(ctx.currentTime * sr)
      })
      .catch(useBuffers)
  } catch {
    useBuffers()
  }

  return {
    pump() {
      if (mode === 'pending' || ctx.state !== 'running') return
      const now = Math.floor(ctx.currentTime * sr)
      if (written < now) written = mode === 'buffers' ? now + Math.ceil(LATENCY * sr) : now
      const target = now + Math.ceil(LATENCY * sr)
      while (written < target) {
        const buf = new Float32Array(CHUNK)
        engine.render(buf)
        if (mode === 'worklet' && node) {
          node.port.postMessage(buf, [buf.buffer])
        } else {
          const ab = ctx.createBuffer(1, CHUNK, sr)
          ab.getChannelData(0).set(buf)
          const src = ctx.createBufferSource()
          src.buffer = ab
          src.connect(dest)
          src.start(written / sr)
        }
        written += CHUNK
      }
    },
  }
}
