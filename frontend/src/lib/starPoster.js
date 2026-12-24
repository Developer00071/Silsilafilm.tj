import { drawIkat } from '../three/ikat.js'

export const POSTER = { width: 1200, height: 1800 }
// Полоса афиши, где стоит снимок: выше имя, ниже название.
const PHOTO = { top: 150, height: 1400 }

const DISPLAY = '"Unbounded Variable", sans-serif'
const TEXT = '"Golos Text Variable", sans-serif'

/** shades - цвета снимка от теней к свету, seed - какой икат, titles - названия на выбор. */
export const GENRES = {
  drama: {
    label: 'Драма', shades: ['#1b0d22', '#7d0f3a', '#e0703a', '#fff1d8'], accent: '#ffb520', seed: 0,
    titles: ['Цепь времени', 'Последний сеанс', 'Дом у Варзоба', 'Письмо из Худжанда'], tagline: 'Одно решение изменит всё',
  },
  action: {
    label: 'Боевик', shades: ['#0c0a12', '#8f1024', '#ff7a1f', '#ffe9b0'], accent: '#ff5a2a', seed: 2,
    titles: ['Перевал', 'Без тормозов', 'Код «Памир»', 'Точка невозврата'], tagline: 'Отступать уже некуда',
  },
  fiction: {
    label: 'Фантастика', shades: ['#050a1e', '#153a8a', '#1fb6c9', '#e6fff8'], accent: '#5ff0e0', seed: 1,
    titles: ['Орбита 2100', 'Сигнал', 'Город над облаками', 'За кольцами'], tagline: 'Будущее уже ищет вас',
  },
  horror: {
    label: 'Ужасы', shades: ['#04070a', '#123038', '#5f8f86', '#e4f2dc'], accent: '#e0263a', seed: 4,
    titles: ['Шёпот в тумане', 'Не оглядывайся', 'Старый кинотеатр', 'Тринадцатый ряд'], tagline: 'Свет погас. Вы здесь не одни',
  },
  anime: {
    label: 'Аниме', shades: ['#2a1450', '#a02a86', '#ff7aa8', '#fff2f4'], accent: '#ffd0e0', seed: 3,
    titles: ['Лепестки над рекой', 'Небесный поезд', 'Хранитель фонарей', 'Весна в Душанбе'], tagline: 'Там, где кончается небо',
  },
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** Снимок в цветах жанра. Яркость растягиваем по самому снимку, чтобы лицо было видно и на тёмном фото. */
function tone(ctx, width, height, shades) {
  const image = ctx.getImageData(0, 0, width, height)
  const { data } = image
  const count = new Uint32Array(256)
  const light = new Uint8ClampedArray(width * height)
  for (let i = 0; i < light.length; i++) {
    light[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11
    count[light[i]] += 1
  }
  const edge = (part) => {
    let sum = 0
    for (let value = 0; value < 256; value++) if ((sum += count[value]) >= light.length * part) return value
    return 255
  }
  const [dark, bright] = [edge(0.02), edge(0.98)]
  const colors = shades.map(rgb)
  const table = Array.from({ length: 256 }, (_, value) => {
    const t = Math.min(1, Math.max(0, (value - dark) / Math.max(40, bright - dark)))
    // Плавная S-кривая, как на печатной афише
    const at = (t * t * (3 - 2 * t) * 0.55 + t * 0.45) * (colors.length - 1)
    const i = Math.min(colors.length - 2, Math.floor(at))
    return colors[i].map((from, k) => from + (colors[i + 1][k] - from) * (at - i))
  })
  let noise = 7
  for (let i = 0; i < light.length; i++) {
    const [r, g, b] = table[light[i]]
    noise = (noise * 1103515245 + 12345) & 0x7fffffff
    const grain = ((noise >> 16) % 19) - 9
    data[i * 4] = r + grain
    data[i * 4 + 1] = g + grain
    data[i * 4 + 2] = b + grain
  }
  ctx.putImageData(image, 0, 0)
}

/** Пока снимка нет, на афише стоит силуэт в луче света. */
function drawSilhouette(ctx, width, height) {
  const glow = ctx.createRadialGradient(width / 2, height * 0.36, 30, width / 2, height * 0.42, width * 0.75)
  glow.addColorStop(0, '#fff')
  glow.addColorStop(0.45, '#999')
  glow.addColorStop(1, '#222')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#0a0a0a'
  ctx.beginPath()
  ctx.ellipse(width / 2, height * 0.37, width * 0.135, height * 0.115, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillRect(width * 0.44, height * 0.44, width * 0.12, height * 0.1)
  ctx.beginPath()
  ctx.moveTo(width * 0.16, height)
  ctx.bezierCurveTo(width * 0.17, height * 0.58, width * 0.3, height * 0.545, width * 0.45, height * 0.515)
  ctx.lineTo(width * 0.55, height * 0.515)
  ctx.bezierCurveTo(width * 0.7, height * 0.545, width * 0.83, height * 0.58, width * 0.84, height)
  ctx.fill()
}

function fit(ctx, text, maxWidth, size, weight, family, maxLines = 1) {
  for (; size > 28; size -= 4) {
    ctx.font = `${weight} ${size}px ${family}`
    const lines = ['']
    for (const word of text.split(' ')) {
      const line = `${lines.at(-1)} ${word}`.trim()
      if (ctx.measureText(line).width > maxWidth && lines.at(-1)) lines.push(word)
      else lines[lines.length - 1] = line
    }
    if (lines.length <= maxLines && lines.every((line) => ctx.measureText(line).width <= maxWidth)) return { size, lines }
  }
  return { size, lines: [text] }
}

/**
 * Рисует афишу. photo - картинка, видео или canvas, null - силуэт.
 * view - { zoom, x, y, mirror }: увеличение и сдвиг снимка от -1 до 1.
 */
export function drawStarPoster(canvas, { photo, view, genre, title, name }) {
  const { width, height } = POSTER
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const { shades, accent, seed, tagline, label } = GENRES[genre]

  if (photo) {
    const [w, h] = [photo.naturalWidth || photo.width, photo.naturalHeight || photo.height]
    const scale = Math.max(width / w, PHOTO.height / h) * view.zoom
    const [dw, dh] = [w * scale, h * scale]
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, width, height)
    ctx.save()
    if (view.mirror) {
      ctx.translate(width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(photo, (width - dw) / 2 + (view.x * (dw - width)) / 2, PHOTO.top + (PHOTO.height - dh) / 2 + (view.y * (dh - PHOTO.height)) / 2, dw, dh)
    ctx.restore()
  } else drawSilhouette(ctx, width, height)
  tone(ctx, width, height, shades)

  const shade = (from, to, stops) => {
    const gradient = ctx.createLinearGradient(0, from, 0, to)
    stops.forEach(([at, alpha]) => gradient.addColorStop(at, `rgb(${rgb(shades[0]).join(' ')} / ${alpha})`))
    ctx.fillStyle = gradient
    ctx.fillRect(0, Math.min(from, to), width, Math.abs(to - from))
  }
  shade(0, 520, [[0, 1], [0.36, 1], [0.55, 0.62], [1, 0]])
  shade(height * 0.5, height, [[0, 0], [0.45, 0.9], [0.6, 1], [1, 1]])

  // Кайма из иката вокруг афиши
  const border = document.createElement('canvas')
  border.width = width
  border.height = height
  const frame = border.getContext('2d')
  drawIkat(frame, width, height, { seed, cell: 100 })
  frame.clearRect(50, 50, width - 100, height - 100)
  ctx.drawImage(border, 0, 0)
  ctx.strokeStyle = accent
  ctx.lineWidth = 5
  ctx.strokeRect(52, 52, width - 104, height - 104)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  const middle = width / 2
  const actor = name.trim() || 'Ваше имя'
  ctx.fillStyle = shades[3]
  ctx.font = `500 34px ${TEXT}`
  ctx.fillText('В главной роли', middle, 142)
  const star = fit(ctx, actor, width - 240, 76, 700, DISPLAY)
  ctx.fillText(star.lines[0], middle, 226)

  const heading = fit(ctx, title.trim() || GENRES[genre].titles[0], width - 220, 148, 900, DISPLAY, 3)
  const step = heading.size * 1.14
  const base = 1512 - (heading.lines.length - 1) * step
  ctx.fillStyle = accent
  heading.lines.forEach((line, i) => ctx.fillText(line, middle, base + i * step))
  ctx.fillStyle = shades[3]
  ctx.font = `500 42px ${TEXT}`
  ctx.fillText(tagline, middle, 1588)
  ctx.font = `600 34px ${TEXT}`
  ctx.fillText(`${label}. Скоро в SilsilaFilm`, middle, 1692)
}
