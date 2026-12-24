// Избранное и прогресс просмотра. Пока у backend нет этих маршрутов,
// данные хранятся в браузере - отдельно для каждого пользователя.
import { getData, session } from './client.js'
import { HAS_LIBRARY } from './config.js'

const key = (name) => `silsila.${name}.${session.read()?.user.id ?? 'guest'}`
const readLocal = (name) => {
  try {
    return JSON.parse(localStorage.getItem(key(name))) ?? {}
  } catch {
    return {}
  }
}
const writeLocal = (name, value) => localStorage.setItem(key(name), JSON.stringify(value))

const toCard = ({ id, title, posterUrl, releaseYear, rating, isOnline, genres }) =>
  ({ id, title, posterUrl, releaseYear, rating, isOnline, genres })

export const getFavorites = async (signal) =>
  HAS_LIBRARY ? getData('/api/favorites', { signal }) : Object.values(readLocal('favorites'))

export async function setFavorite(movie, isFavorite) {
  if (HAS_LIBRARY) return getData(`/api/favorites/${movie.id}`, { method: isFavorite ? 'POST' : 'DELETE' })
  const items = readLocal('favorites')
  if (isFavorite) items[movie.id] = toCard(movie)
  else delete items[movie.id]
  writeLocal('favorites', items)
}

// Смотреть можно без входа, но сервер помнит прогресс только вошедших.
// У открытых фильмов и демо-ролика нет номера в базе, их прогресс остаётся в браузере.
const onServer = (movieId) => HAS_LIBRARY && Number(movieId) > 0 && Boolean(session.read())

export const getProgress = async (movieId, signal) =>
  onServer(movieId)
    ? getData(`/api/watch-progress/${movieId}`, { signal })
    : readLocal('progress')[movieId] ?? { positionSeconds: 0, durationSeconds: 0 }

export async function saveProgress(movieId, positionSeconds, durationSeconds) {
  const body = { positionSeconds: Math.floor(positionSeconds), durationSeconds: Math.floor(durationSeconds) }
  if (onServer(movieId)) return getData(`/api/watch-progress/${movieId}`, { method: 'PUT', body })
  writeLocal('progress', { ...readLocal('progress'), [movieId]: body })
}
