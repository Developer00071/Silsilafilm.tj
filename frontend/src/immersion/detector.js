// Угадывает сцену по самому кадру и звуку, если у фильма нет разметки.
// Это приблизительная оценка: много синего и движения - вода, частые удары - бой,
// тёплый кадр с треском - огонь, тёмный холодный кадр с шумом - гроза.
const WIDTH = 32
const HEIGHT = 18
const PIXELS = WIDTH * HEIGHT
const clamp01 = (value) => Math.min(1, Math.max(0, value))

export function createDetector(video) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const scores = { storm: 0, flood: 0, battle: 0, fire: 0 }
  let previous = null
  let current = null

  /** loudness - громкость, punch - частота ударов, оба 0..1. Вызывать примерно пять раз в секунду. */
  return function detect(loudness, punch) {
    if (video.readyState < 2 || video.paused) return current
    ctx.drawImage(video, 0, 0, WIDTH, HEIGHT)
    const { data } = ctx.getImageData(0, 0, WIDTH, HEIGHT)
    let blue = 0
    let warm = 0
    let light = 0
    let motion = 0
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]]
      if (b > r * 1.25 && g > r && b > 45) blue++
      if (r > 40 && r > b * 1.5 && r > g * 1.15) warm++
      light += r + g + b
      if (previous) motion += Math.abs(r - previous[i]) + Math.abs(g - previous[i + 1]) + Math.abs(b - previous[i + 2])
    }
    previous = data
    blue /= PIXELS
    warm /= PIXELS
    light /= PIXELS * 765
    motion = clamp01(motion / (PIXELS * 765) / 0.07)

    const raw = {
      flood: clamp01((blue - 0.45) * 2.4) * motion,
      fire: clamp01((warm - 0.35) * 2.5) * clamp01(loudness * 2) * (1 - punch),
      battle: clamp01((punch - 0.4) * 2) * clamp01(1 - blue * 2),
      storm: clamp01((0.24 - light) * 10) * clamp01(blue * 6) * clamp01((0.45 - blue) * 5) * clamp01((loudness - 0.3) * 2),
    }
    // Сглаживаем: одна склейка не должна включать эффект.
    for (const name in scores) scores[name] += (raw[name] - scores[name]) * 0.12
    const [name, score] = Object.entries(scores).sort((a, b) => b[1] - a[1])[0]
    if (score > 0.34) current = name
    else if (!current || scores[current] < 0.18) current = null
    return current
  }
}
