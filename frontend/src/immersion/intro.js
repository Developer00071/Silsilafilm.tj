// Титр с названием фильма, идёт сразу перед ним.
const WIDTH = 1280
const HEIGHT = 720
const TITLE = 3.4

const clamp01 = (value) => Math.min(1, Math.max(0, value))

function fitText(ctx, text, maxWidth, size, weight) {
  do ctx.font = `${weight} ${size}px "Unbounded Variable", sans-serif`
  while (ctx.measureText(text).width > maxWidth && (size -= 4) > 26)
  if (ctx.measureText(text).width <= maxWidth) return { size, lines: [text] }
  const lines = ['']
  for (const word of text.split(' ')) {
    const line = `${lines.at(-1)} ${word}`.trim()
    if (ctx.measureText(line).width > maxWidth && lines.at(-1)) lines.push(word)
    else lines[lines.length - 1] = line
  }
  return { size, lines }
}

function drawTitle(ctx, movie, time) {
  const show = clamp01(time / 0.7) * clamp01((TITLE - time) / 0.6)
  ctx.fillStyle = '#07040a'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.globalAlpha = show
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#ffb520'
  ctx.font = '500 30px "Golos Text Variable", sans-serif'
  ctx.fillText('SilsilaFilm представляет', WIDTH / 2, 170)
  ctx.fillStyle = '#fff1d8'
  const { size, lines } = fitText(ctx, movie.title, WIDTH - 200, 104, 800)
  // Титр чуть приближается к зрителю.
  ctx.save()
  ctx.translate(WIDTH / 2, 375)
  ctx.scale(0.96 + time * 0.018, 0.96 + time * 0.018)
  lines.forEach((line, i) => ctx.fillText(line, 0, size * 0.35 + (i - (lines.length - 1) / 2) * size * 1.2))
  ctx.restore()
  ctx.fillStyle = '#cdb3c3'
  ctx.font = '500 32px "Golos Text Variable", sans-serif'
  const original = movie.originalTitle !== movie.title && movie.originalTitle
  ctx.fillText([original, movie.releaseYear].filter(Boolean).join(', '), WIDTH / 2, 560)
  ctx.font = '400 23px "Golos Text Variable", sans-serif'
  ctx.fillText(movie.credit ?? '', WIDTH / 2, 655, WIDTH - 120)
  ctx.globalAlpha = 1
}

/** Рисует титр на canvas. Возвращает функцию остановки. onEnd вызывается один раз. */
export function playIntro(canvas, movie, onEnd) {
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  let frame = 0
  let start = null
  function draw(now) {
    start ??= now
    const time = (now - start) / 1000
    drawTitle(ctx, movie, Math.min(TITLE, time))
    if (time >= TITLE) return onEnd()
    frame = requestAnimationFrame(draw)
  }
  frame = requestAnimationFrame(draw)
  return () => cancelAnimationFrame(frame)
}
