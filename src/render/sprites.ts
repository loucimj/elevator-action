// All character art is defined here as pixel strings, one char per pixel.
// '.' is transparent. Sprites face right; left-facing copies are mirrored.

export type SpriteRows = readonly string[]

const AGENT_COLORS: Record<string, string> = {
  k: '#0d0a14',
  h: '#3b2414',
  s: '#f2c09b',
  o: '#ff8a1c',
  c: '#2bb3a3',
  C: '#1b7a70',
  p: '#2a2f45',
  b: '#120f18',
  g: '#b8bccb',
}

const WARDEN_COLORS: Record<string, string> = {
  k: '#0d0a14',
  H: '#2b2233',
  v: '#7cf2ff',
  s: '#d9a27f',
  m: '#8c2f4b',
  M: '#5e1d33',
  w: '#f1ecff',
  d: '#1f1b29',
  g: '#b8bccb',
}

const AGENT_TOP = [
  '....kkkk....',
  '...khhhhk...',
  '..khhhhsk...',
  '..khhssss...',
  '...kssss....',
  '....oooo....',
  '...ooccco...',
  '..kccccccc..',
  '..kcCcccccc.',
  '..kcCcccggg.',
  '..kcCccc....',
  '..kccccc....',
  '...ccccc....',
  '...cCccC....',
  '...cCccC....',
]

export const AGENT_STAND: SpriteRows = [
  ...AGENT_TOP,
  '...pppp.....',
  '...pp.pp....',
  '...pp.pp....',
  '...pp.pp....',
  '...pp.pp....',
  '..bbb.bbb...',
  '..bbb.bbb...',
]

export const AGENT_WALK1: SpriteRows = [
  ...AGENT_TOP,
  '...pppp.....',
  '..pp..pp....',
  '..pp...pp...',
  '.pp....pp...',
  '.pp.....pp..',
  'bbb.....bbb.',
  'bbb......bb.',
]

export const AGENT_WALK2: SpriteRows = [
  ...AGENT_TOP,
  '...pppp.....',
  '....ppp.....',
  '....pp......',
  '....pp......',
  '...ppp......',
  '...bbbb.....',
  '...bbbb.....',
]

export const AGENT_CROUCH: SpriteRows = [
  '....kkkk....',
  '...khhhhk...',
  '..khhhhsk...',
  '..khhssss...',
  '...kssss....',
  '...ooooo....',
  '..kcccccccc.',
  '..kcCcccggg.',
  '..kcCccc....',
  '..ccccccc...',
  '..pppppp....',
  '.pppp.ppp...',
  '.bbb...bbb..',
  '.bbb...bbb..',
]

export const AGENT_KICK: SpriteRows = [
  '....kkkk....',
  '...khhhhk...',
  '..khhhhsk...',
  '..khhssss...',
  '...kssss....',
  '....oooo....',
  '..oooccc....',
  '.o.kccccc...',
  '...kcCcccgg.',
  '...kcCccc...',
  '...kccccc...',
  '...cCcccc...',
  '...pppppppbb',
  '...ppppppppb',
  '...pp.......',
  '...pp.......',
  '..pp........',
  '..bbb.......',
  '..bb........',
  '............',
]

const WARDEN_TOP = [
  '............',
  '...kkkkk....',
  '..kHHHHHk...',
  'kHHHHHHHHHk.',
  '...ksvvvv...',
  '...ksssss...',
  '....kss.....',
  '...mmwmm....',
  '..mmmwmmm...',
  '..mMmmwmmm..',
  '..mMmmmmggg.',
  '..mMmmmm....',
  '..mmmmmm....',
  '..mMmmmMm...',
  '..mMmmmMm...',
]

export const WARDEN_STAND: SpriteRows = [
  ...WARDEN_TOP,
  '..mmmmmmm...',
  '...dd.dd....',
  '...dd.dd....',
  '...dd.dd....',
  '...dd.dd....',
  '..kkk.kkk...',
  '..kkk.kkk...',
]

export const WARDEN_WALK1: SpriteRows = [
  ...WARDEN_TOP,
  '..mmmmmmm...',
  '..dd..dd....',
  '..dd...dd...',
  '.dd....dd...',
  '.dd.....dd..',
  'kkk.....kkk.',
  'kk.......kk.',
]

export const WARDEN_WALK2: SpriteRows = [
  ...WARDEN_TOP,
  '..mmmmmmm...',
  '....ddd.....',
  '....dd......',
  '....dd......',
  '...ddd......',
  '...kkkk.....',
  '...kkkk.....',
]

export const WARDEN_CROUCH: SpriteRows = [
  '...kkkkk....',
  '..kHHHHHk...',
  'kHHHHHHHHHk.',
  '...ksvvvv...',
  '...ksssss...',
  '...mmwmm....',
  '..mmmwmmmm..',
  '..mMmmmmggg.',
  '..mMmmmm....',
  '..mmmmmmm...',
  '..ddddddd...',
  '.dddd.ddd...',
  '.kkk...kkk..',
  '.kkk...kkk..',
]

export interface SpriteSheet {
  right: HTMLCanvasElement
  left: HTMLCanvasElement
  w: number
  h: number
}

export function bakeSprite(rows: SpriteRows, colors: Record<string, string>): SpriteSheet {
  const h = rows.length
  const w = rows[0]?.length ?? 0
  const right = document.createElement('canvas')
  right.width = w
  right.height = h
  const rc = right.getContext('2d')
  const left = document.createElement('canvas')
  left.width = w
  left.height = h
  const lc = left.getContext('2d')
  if (!rc || !lc) throw new Error('2d context unavailable')
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = colors[row[x] ?? '.']
      if (!c) continue
      rc.fillStyle = c
      rc.fillRect(x, y, 1, 1)
      lc.fillStyle = c
      lc.fillRect(w - 1 - x, y, 1, 1)
    }
  })
  return { right, left, w, h }
}

export interface Sprites {
  agent: Record<'stand' | 'walk1' | 'walk2' | 'crouch' | 'kick', SpriteSheet>
  warden: Record<'stand' | 'walk1' | 'walk2' | 'crouch', SpriteSheet>
}

export function bakeAll(): Sprites {
  return {
    agent: {
      stand: bakeSprite(AGENT_STAND, AGENT_COLORS),
      walk1: bakeSprite(AGENT_WALK1, AGENT_COLORS),
      walk2: bakeSprite(AGENT_WALK2, AGENT_COLORS),
      crouch: bakeSprite(AGENT_CROUCH, AGENT_COLORS),
      kick: bakeSprite(AGENT_KICK, AGENT_COLORS),
    },
    warden: {
      stand: bakeSprite(WARDEN_STAND, WARDEN_COLORS),
      walk1: bakeSprite(WARDEN_WALK1, WARDEN_COLORS),
      walk2: bakeSprite(WARDEN_WALK2, WARDEN_COLORS),
      crouch: bakeSprite(WARDEN_CROUCH, WARDEN_COLORS),
    },
  }
}
