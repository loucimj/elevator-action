import { describe, expect, it } from 'vitest'
import { BASS, LEAD, midiToHz } from '../src/audio/tune'

describe('theme tune', () => {
  it('has bass and lead of the same 8-bar length', () => {
    expect(BASS).toHaveLength(64)
    expect(LEAD).toHaveLength(64)
  })

  it('stays in a sensible register', () => {
    for (const n of BASS) expect(n).toBeGreaterThanOrEqual(36)
    for (const n of LEAD.filter((x) => x > 0)) {
      expect(n).toBeGreaterThanOrEqual(60)
      expect(n).toBeLessThanOrEqual(84)
    }
  })

  it('converts MIDI to frequency', () => {
    expect(midiToHz(69)).toBeCloseTo(440)
    expect(midiToHz(81)).toBeCloseTo(880)
  })
})
