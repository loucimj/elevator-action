// "Thirty Down" theme: an original 8-bar loop in D minor, eighth-note grid.
// MIDI note numbers, 0 = rest. Pure data so it can be tested and reused.

export const TEMPO_BPM = 138

export const BASS: readonly number[] = [
  // Dm
  38, 38, 50, 38, 38, 48, 45, 41,
  // Bb
  46, 46, 58, 46, 46, 53, 50, 46,
  // C
  48, 48, 60, 48, 48, 55, 52, 48,
  // A
  45, 45, 57, 45, 49, 52, 45, 57,
  // repeat with a walking turnaround
  38, 38, 50, 38, 38, 48, 45, 41, 46, 46, 58, 46, 46, 53, 50, 46, 48, 48, 60, 48, 43, 47, 50, 55,
  45, 45, 57, 45, 52, 49, 45, 40,
]

export const LEAD: readonly number[] = [
  74, 0, 72, 74, 0, 69, 0, 65, 70, 0, 69, 70, 0, 65, 0, 62, 67, 0, 69, 72, 0, 76, 74, 72, 73, 0, 0,
  69, 0, 73, 76, 0, 62, 65, 69, 74, 0, 72, 69, 0, 70, 69, 65, 62, 0, 65, 70, 0, 72, 0, 67, 72, 76,
  0, 74, 72, 69, 0, 73, 0, 76, 0, 81, 0,
]

export function midiToHz(n: number): number {
  return 440 * Math.pow(2, (n - 69) / 12)
}
