// Original 5-row pixel font. Glyphs are row-major cells, 3 wide (5 for M and W).
const GLYPHS: Record<string, string> = {
  A: '.#.#.#####.##.#',
  B: '##.#.###.#.###.',
  C: '.###..#..#...##',
  D: '##.#.##.##.###.',
  E: '####..##.#..###',
  F: '####..##.#..#..',
  G: '.###..#.##.#.##',
  H: '#.##.#####.##.#',
  I: '###.#..#..#.###',
  J: '..#..#..##.#.#.',
  K: '#.##.###.#.##.#',
  L: '#..#..#..#..###',
  M: '#...###.###.#.##...##...#',
  N: '##.#.##.##.##.#',
  O: '.#.#.##.##.#.#.',
  P: '##.#.###.#..#..',
  Q: '.#.#.##.###..##',
  R: '##.#.###.#.##.#',
  S: '.###...#...###.',
  T: '###.#..#..#..#.',
  U: '#.##.##.##.####',
  V: '#.##.##.##.#.#.',
  W: '#...##...##.#.###.###...#',
  X: '#.##.#.#.#.##.#',
  Y: '#.##.#.#..#..#.',
  Z: '###..#.#.#..###',
  '0': '####.##.##.####',
  '1': '.#.##..#..#.###',
  '2': '##...#.#.#..###',
  '3': '##...#.#...###.',
  '4': '#.##.####..#..#',
  '5': '####..##...###.',
  '6': '.###..####.####',
  '7': '###..#.#..#..#.',
  '8': '####.#####.####',
  '9': '####.####..###.',
  ':': '....#.....#....',
  '-': '......###......',
  '.': '.............#.',
  '/': '..#..#.#.#..#..',
  '!': '.#..#..#.....#.',
  '?': '##...#.#.....#.',
  "'": '.#..#..........',
  x: '...#.#.#.#.#...',
  '>': '#...#...#.#.#..',
  '<': '..#.#.#...#...#',
  ',': '..........#.#..',
  '(': '.#.#..#..#...#.',
  ')': '.#...#..#..#.#.',
  '+': '....#.###.#....',
  '*': '#.#.#.#.#.#.#.#',
}

function glyph(ch: string): string {
  return GLYPHS[ch] ?? GLYPHS['?'] ?? ''
}

/** Glyphs are 3 cells wide, except a few 5-wide letters (M, W) for legibility. */
function glyphWidth(g: string): number {
  return g.length / 5
}

function charOf(raw: string): string {
  return raw === 'x' ? 'x' : raw.toUpperCase()
}

export function textWidth(text: string, scale = 1): number {
  let w = 0
  for (const raw of text) w += raw === ' ' ? 4 : glyphWidth(glyph(charOf(raw))) + 1
  return Math.max(0, w - 1) * scale
}

export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  scale = 1,
): void {
  ctx.fillStyle = color
  let cx = Math.round(x)
  const cy = Math.round(y)
  for (const raw of text) {
    if (raw === ' ') {
      cx += 4 * scale
      continue
    }
    const g = glyph(charOf(raw))
    const gw = glyphWidth(g)
    for (let i = 0; i < g.length; i++) {
      if (g[i] === '#')
        ctx.fillRect(cx + (i % gw) * scale, cy + Math.floor(i / gw) * scale, scale, scale)
    }
    cx += (gw + 1) * scale
  }
}

export function drawTextCentered(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  color: string,
  scale = 1,
): void {
  drawText(ctx, text, cx - Math.floor(textWidth(text, scale) / 2), y, color, scale)
}

/** Text with a 1px dark drop shadow for readability over the scene. */
export function drawTextShadow(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  scale = 1,
): void {
  drawText(ctx, text, x + scale, y + scale, '#07060d', scale)
  drawText(ctx, text, x, y, color, scale)
}
