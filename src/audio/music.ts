// Music for two square voices plus noise percussion, sequenced in 60 Hz ticks.
import { decay, envLevel } from './envelope'
import type { NoiseRegs, ToneRegs } from './psg'
import { midiHz, tonePeriod } from './psg'
import { BASS, LEAD } from './tune'

/** Note values: MIDI number = trigger, 0 = rest, -1 = hold the previous note. */
export interface Song {
  speed: number // ticks per row
  lead: readonly number[]
  bass: readonly number[]
  drums: string // k kick, s snare, h hat, . none
  loop: boolean
}

export interface SeqPos {
  row: number
  rowTick: number
  trigger: boolean
  ended: boolean
}

export function songRows(song: Song): number {
  return song.lead.length
}

export function songTicks(song: Song): number {
  return songRows(song) * song.speed
}

/** Where the sequencer is at a given driver tick. */
export function seqPos(song: Song, tick: number): SeqPos {
  const rows = songRows(song)
  const abs = Math.floor(tick / song.speed)
  const rowTick = tick - abs * song.speed
  if (!song.loop && abs >= rows) return { row: rows - 1, rowTick, trigger: false, ended: true }
  return { row: abs % rows, rowTick, trigger: rowTick === 0, ended: false }
}

export interface MusicRegs {
  a: ToneRegs
  b: ToneRegs
  n: NoiseRegs
}

const LEAD_ENV = decay(12, 2, 7)
const BASS_ENV = decay(11, 3, 6)
const DRUMS: Record<string, { period: number; env: readonly number[] }> = {
  k: { period: 28, env: [15, 12, 9, 6, 3, 1] },
  s: { period: 6, env: [13, 11, 9, 7, 5, 3, 1] },
  h: { period: 1, env: [7, 4, 2] },
}

/** Find the note sounding at an absolute row and how many ticks since it started. */
function voiceAt(
  notes: readonly number[],
  song: Song,
  tick: number,
): { note: number; age: number } {
  const rows = notes.length
  let abs = Math.floor(tick / song.speed)
  for (let back = 0; back < rows; back++, abs--) {
    if (abs < 0) break
    const n = notes[((abs % rows) + rows) % rows] ?? 0
    if (n === -1) continue
    return { note: n, age: tick - abs * song.speed }
  }
  return { note: 0, age: 0 }
}

/** Chip registers for the music at a tick (pure, no state). */
export function musicFrame(song: Song, tick: number): MusicRegs {
  const pos = seqPos(song, tick)
  const off: MusicRegs = {
    a: { period: 0, vol: 0 },
    b: { period: 0, vol: 0 },
    n: { period: 0, vol: 0 },
  }
  if (pos.ended) return off
  const lead = voiceAt(song.lead, song, tick)
  if (lead.note > 0) {
    const p = tonePeriod(midiHz(lead.note))
    // a little delayed vibrato on long notes, in whole period steps like a driver would
    const vib = lead.age > 14 ? (Math.floor(lead.age / 3) % 2 === 0 ? 1 : -1) : 0
    off.a = { period: p + vib, vol: envLevel(LEAD_ENV, lead.age) }
  }
  const bass = voiceAt(song.bass, song, tick)
  if (bass.note > 0)
    off.b = { period: tonePeriod(midiHz(bass.note)), vol: envLevel(BASS_ENV, bass.age) }
  const d = DRUMS[song.drums[pos.row] ?? '.']
  if (d && pos.rowTick < d.env.length) off.n = { period: d.period, vol: d.env[pos.rowTick] ?? 0 }
  return off
}

export const THEME: Song = {
  speed: 13, // about 138 bpm in eighth notes
  lead: LEAD,
  bass: BASS,
  drums: 'khshkksh'.repeat(7) + 'khshssss',
  loop: true,
}

export const INTRO: Song = {
  speed: 7,
  lead: [62, -1, 65, -1, 69, -1, 74, -1, -1, -1, 73, -1, 74, -1, -1, -1, -1, -1, 0, 0],
  bass: [38, -1, -1, -1, 41, -1, -1, -1, 45, -1, 45, -1, 50, -1, -1, -1, -1, -1, 0, 0],
  drums: 'k.h.k.h.s.s.k...s...',
  loop: false,
}
