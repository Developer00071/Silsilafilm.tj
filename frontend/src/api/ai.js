import { getData } from './client.js'

const MB = 1024 * 1024

export const recommend = (text) => getData('/api/ai/recommend', { method: 'POST', body: { text } })

export function searchByMedia(file) {
  const body = new FormData()
  body.append('file', file)
  return getData('/api/ai/search-by-media', { method: 'POST', body })
}

/** Возвращает текст ошибки или null, если файл можно отправлять. */
export function checkMedia(file) {
  const isPhoto = /\.(jpe?g|png|webp)$/i.test(file.name)
  const isVideo = /\.mp4$/i.test(file.name)
  if (!isPhoto && !isVideo) return 'Подойдут фото JPG, PNG, WEBP или видео MP4.'
  if (isPhoto && file.size > 5 * MB) return 'Фото больше 5 МБ. Выберите файл поменьше.'
  if (isVideo && file.size > 10 * MB) return 'Видео больше 10 МБ. Обрежьте его до нескольких секунд.'
  return null
}
