// Разметка сцен: когда и какой эффект включать. Ключ - videoUrl фильма.
// Новую разметку удобно делать прямо в плеере: откройте /watch/{id}?mark
export const EFFECTS = { storm: 'Гроза', flood: 'Вода', battle: 'Бой', fire: 'Огонь' }

const SCENES = {
  '/demo/immersion.mp4': [
    { from: 5, to: 14, effect: 'storm' },
    { from: 14, to: 25, effect: 'flood' },
    { from: 25, to: 37, effect: 'battle' },
    { from: 37, to: 46, effect: 'fire' },
  ],
}

const key = (videoUrl) => `silsila.scenes.${videoUrl}`

export function getScenes(videoUrl) {
  try {
    return JSON.parse(localStorage.getItem(key(videoUrl))) ?? SCENES[videoUrl] ?? []
  } catch {
    return SCENES[videoUrl] ?? []
  }
}
export const saveScenes = (videoUrl, scenes) => localStorage.setItem(key(videoUrl), JSON.stringify(scenes))
export const clearScenes = (videoUrl) => localStorage.removeItem(key(videoUrl))

export const sceneAt = (scenes, time) => scenes.find((scene) => time >= scene.from && time < scene.to)
