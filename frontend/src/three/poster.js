import { drawIkat } from './ikat.js'

const WIDTH = 400
const HEIGHT = 600

function wrap(ctx, text, maxWidth) {
  const lines = ['']
  for (const word of text.split(' ')) {
    const line = `${lines.at(-1)} ${word}`.trim()
    if (ctx.measureText(line).width > maxWidth && lines.at(-1)) lines.push(word)
    else lines[lines.length - 1] = line
  }
  return lines
}

/** У свободных фильмов вместо номера текстовый адрес, а узору нужно число. */
const seedOf = (id) => (Number.isInteger(id) ? id : [...String(id)].reduce((sum, c) => sum + c.charCodeAt(0), 0))

/** Постер-афиша для фильмов, у которых картинки нет или она не загрузилась. */
export function drawPoster(movie) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  drawIkat(ctx, WIDTH, HEIGHT, { seed: seedOf(movie.id), cell: [200, 133, 400][seedOf(movie.id) % 3] })

  let size = 46
  let lines
  do {
    ctx.font = `800 ${size}px "Unbounded Variable", sans-serif`
    lines = wrap(ctx, movie.title, WIDTH - 60)
    size -= 3
  } while (size > 20 && Math.max(...lines.map((l) => ctx.measureText(l).width)) > WIDTH - 60)

  const lineHeight = size * 1.25
  const block = lines.length * lineHeight + 74
  ctx.fillStyle = '#1b0d22'
  ctx.fillRect(0, HEIGHT - block, WIDTH, block)
  ctx.fillStyle = '#fff1d8'
  lines.forEach((line, i) => ctx.fillText(line, 30, HEIGHT - block + 26 + lineHeight * (i + 0.75)))
  ctx.font = '500 22px "Golos Text Variable", sans-serif'
  ctx.fillStyle = '#ffb520'
  ctx.fillText([movie.releaseYear, movie.genres?.[0]].filter(Boolean).join(', '), 30, HEIGHT - 26)
  return canvas
}

const cache = new Map()
export function posterDataUrl(movie) {
  const key = `${movie.id}:${movie.title}`
  if (!cache.has(key)) cache.set(key, drawPoster(movie).toDataURL('image/jpeg', 0.85))
  return cache.get(key)
}
