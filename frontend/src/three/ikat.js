// Икат - таджикский шёлк с размытыми по нити ромбами. Один узор в двух видах:
// для шейдеров (GLSL) и для обычных элементов страницы (canvas).

export const COLORS = {
  ground: '#1b0d22', crimson: '#d3173f', saffron: '#ffb520', teal: '#12a08a', cream: '#fff1d8', wine: '#7d0f3a',
}

export const ikatGlsl = /* glsl */ `
  float ikatHash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  vec3 ikat(vec2 p) {
    // Каждая нить основы чуть сдвинута - отсюда «перистые» края.
    float thread = floor(p.x * 46.0);
    p.y += (ikatHash(thread) - 0.5) * 0.09 + sin(thread * 0.7) * 0.012;
    vec2 cell = floor(p);
    vec2 f = abs(fract(p) - 0.5) * 2.0;
    float d = f.x + f.y;
    float odd = mod(cell.x + cell.y, 2.0);
    vec3 crimson = vec3(0.65, 0.008, 0.05), saffron = vec3(1.0, 0.46, 0.014), teal = vec3(0.006, 0.35, 0.25);
    vec3 cream = vec3(1.0, 0.88, 0.69), wine = vec3(0.2, 0.005, 0.042), ink = vec3(0.011, 0.004, 0.016);
    vec3 c = odd < 0.5 ? crimson : wine;
    c = mix(c, saffron, step(d, 1.02));
    c = mix(c, ink, step(d, 0.84));
    c = mix(c, odd < 0.5 ? teal : crimson, step(d, 0.72));
    c = mix(c, cream, step(d, 0.42));
    c = mix(c, odd < 0.5 ? crimson : teal, step(d, 0.26));
    return c * (0.86 + 0.14 * ikatHash(thread + 9.0));
  }
`

const random = (seed) => {
  let s = seed * 9301 + 49297
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

const PALETTES = [
  [COLORS.crimson, COLORS.saffron, COLORS.ground, COLORS.teal, COLORS.cream],
  [COLORS.teal, COLORS.cream, COLORS.wine, COLORS.saffron, COLORS.ground],
  [COLORS.saffron, COLORS.wine, COLORS.cream, COLORS.crimson, COLORS.ground],
  [COLORS.wine, COLORS.saffron, COLORS.teal, COLORS.cream, COLORS.crimson],
  ['#3d2a78', COLORS.cream, COLORS.crimson, COLORS.saffron, COLORS.ground],
]

/** Рисует икат нитями шириной 2-3 пикселя. */
export function drawIkat(ctx, width, height, { seed = 1, cell = 120 } = {}) {
  const next = random(seed + 1)
  const colors = PALETTES[seed % PALETTES.length]
  const thread = Math.max(2, Math.round(cell / 46))
  ctx.fillStyle = colors[0]
  ctx.fillRect(0, 0, width, height)
  for (let x = 0; x < width; x += thread) {
    const jitter = (next() - 0.5) * cell * 0.13
    const fx = Math.abs((((x + thread / 2) / cell) % 1) - 0.5) * 2
    for (let row = -1; row <= height / cell + 1; row++) {
      const middle = (row + 0.5) * cell + jitter
      ;[1.02, 0.84, 0.72, 0.42].forEach((size, i) => {
        const half = ((size - fx) * cell) / 2
        if (half <= 0) return
        ctx.fillStyle = colors[i + 1] ?? colors[0]
        ctx.fillRect(x, middle - half, thread, half * 2)
      })
    }
  }
}

/** Кайма для страниц: картинка создаётся один раз и попадает в CSS-переменную --ikat. */
export function installIkatCss() {
  const canvas = document.createElement('canvas')
  canvas.width = 192
  canvas.height = 48
  drawIkat(canvas.getContext('2d'), 192, 48, { seed: 0, cell: 48 })
  document.documentElement.style.setProperty('--ikat', `url(${canvas.toDataURL()})`)
}
