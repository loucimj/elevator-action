import { TICK_MS } from './constants'

export interface LoopHandlers {
  update: () => void
  render: (alpha: number) => void
}

// Fixed 60 Hz simulation, rendering once per animation frame with an
// interpolation factor between the previous and current simulation state.
export function startLoop(handlers: LoopHandlers): () => void {
  let acc = 0
  let last = performance.now()
  let running = true
  let raf = 0

  const frame = (now: number) => {
    if (!running) return
    acc += Math.min(now - last, 250)
    last = now
    let steps = 0
    while (acc >= TICK_MS && steps < 5) {
      handlers.update()
      acc -= TICK_MS
      steps++
    }
    if (steps === 5) acc = 0
    handlers.render(acc / TICK_MS)
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return () => {
    running = false
    cancelAnimationFrame(raf)
  }
}
