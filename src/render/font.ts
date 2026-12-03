// Original 3x5 pixel font. Each glyph is five rows of three cells, row-major.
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
  M: '#.########.##.#',
  N: '##.#.##.##.##.#',
  O: '.#.#.##.##.#.#.',
  P: '##.#.###.#..#..',
  Q: '.#.#.##.###..##',
  R: '##.#.###.#.##.#',
  S: '.###...#...###.',
  T: '###.#..#..#..#.',
  U: '#.##.##.##.####',
  V: '#.##.##.##.#.#.',
  W: '#.##.########.#',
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

function rows(ch: string): string {
  return GLYPHS[ch] ?? GLYPHS['?'] ?? ''
}

export function textWidth(text: string, scale = 1): number {
  return text.length === 0 ? 0 : (text.length * 4 - 1) * scale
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
    const ch = raw === 'x' ? 'x' : raw.toUpperCase()
    if (ch !== ' ') {
      const g = rows(ch)
      for (let i = 0; i < 15; i++) {
        if (g[i] === '#')
          ctx.fillRect(cx + (i % 3) * scale, cy + Math.floor(i / 3) * scale, scale, scale)
      }
    }
    cx += 4 * scale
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
