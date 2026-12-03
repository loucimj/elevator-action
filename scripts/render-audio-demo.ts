// Renders the chip audio offline to a WAV: intro jingle, every effect in turn,
// the elevator hum, then a few bars of the theme. Run:
//   npx vite-node scripts/render-audio-demo.ts out.wav
import { writeFileSync } from 'node:fs'
import { SoundEngine } from '../src/audio/engine'
import { INTRO, THEME, songTicks } from '../src/audio/music'
import { SFX, sfxLength, type SfxName } from '../src/audio/sfx'

const SR = 44100
const engine = new SoundEngine(SR)
const chunks: Float32Array[] = []

function run(ticks: number): void {
  const buf = new Float32Array(Math.round((ticks * SR) / 60))
  engine.render(buf)
  chunks.push(buf)
}

engine.setMusic('title')
run(songTicks(INTRO) + 6)
engine.setMusic(null)
const order: SfxName[] = [
  'start',
  'shoot',
  'enemyShoot',
  'jump',
  'kick',
  'enemyDown',
  'lamp',
  'door',
  'item',
  'ding',
  'crush',
  'fallWhistle',
  'fallThud',
  'playerDown',
  'allItems',
  'extraLife',
  'locked',
  'clear',
  'gameOver',
]
for (const name of order) {
  engine.trigger(name)
  run(sfxLength(SFX[name]) + 5)
}
engine.setHum(true)
run(60)
engine.setHum(false)
engine.setMusic('theme')
run(THEME.speed * 8 * 2)
engine.trigger('shoot')
run(THEME.speed * 8)

const total = chunks.reduce((n, c) => n + c.length, 0)
const pcm = Buffer.alloc(44 + total * 2)
pcm.write('RIFF', 0)
pcm.writeUInt32LE(36 + total * 2, 4)
pcm.write('WAVE', 8)
pcm.write('fmt ', 12)
pcm.writeUInt32LE(16, 16)
pcm.writeUInt16LE(1, 20)
pcm.writeUInt16LE(1, 22)
pcm.writeUInt32LE(SR, 24)
pcm.writeUInt32LE(SR * 2, 28)
pcm.writeUInt16LE(2, 32)
pcm.writeUInt16LE(16, 34)
pcm.write('data', 36)
pcm.writeUInt32LE(total * 2, 40)
let o = 44
for (const c of chunks) {
  for (const s of c) {
    pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(s * 0.9 * 32767))), o)
    o += 2
  }
}
const out = process.argv[2] ?? 'thirty-down-audio-demo.wav'
writeFileSync(out, pcm)
console.log(`wrote ${out}: ${(total / SR).toFixed(1)} s`)
