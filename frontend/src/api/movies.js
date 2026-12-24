import { ApiError, getData, request, session } from './client.js'
import { HAS_NEW_MOVIES, fileUrl } from './config.js'

export function getMovies({ search, genreId, onlineOnly, pageNumber = 1, pageSize = 20 } = {}, signal) {
  const query = new URLSearchParams({ pageNumber, pageSize })
  if (search) query.set('search', search)
  if (genreId) query.set('genreId', genreId)
  if (onlineOnly) query.set('onlineOnly', 'true')
  return request(`/api/movies?${query}`, { signal })
}

export const getNewMovies = async (signal) =>
  HAS_NEW_MOVIES ? getData('/api/movies/new', { signal }) : (await getMovies({ pageSize: 12 }, signal)).data

export const getMovie = (id, signal) => getData(`/api/movies/${id}`, { signal })
/** Ищет во всём Кинопоиске. Найденные фильмы сразу попадают в каталог. */
export const findMovies = (title) => getData('/api/movies/find', { method: 'POST', body: { title } })
export const getGenres = (signal) => getData('/api/genres', { signal })

const getWatchLink = (id, signal) => getData(`/api/movies/${id}/watch`, { signal })

/**
 * Фильм с временной ссылкой на видео. Ссылку сервер даёт только с подпиской.
 * Без подписки videoUrl пустой, а isLocked - true.
 */
export async function getWatchableMovie(id, signal) {
  const movie = await getMovie(id, signal)
  if (!movie.videoUrl) return movie
  // У ссылки каждый раз новый токен, поэтому разметку сцен ищем по постоянному адресу.
  const base = { ...movie, sceneKey: movie.videoUrl }
  const locked = { ...base, videoUrl: null, isLocked: true }
  if (!session.read()) return locked
  try {
    return { ...base, videoUrl: (await getWatchLink(id, signal)).videoUrl }
  } catch (error) {
    if ([401, 403].includes(error.status)) return locked
    throw error
  }
}

export async function downloadMovie(id) {
  const url = fileUrl((await getWatchLink(id)).downloadUrl)
  // Сначала просим один байт: если файла нет, покажем ошибку, а не пустую страницу.
  const probe = await fetch(url, { headers: { Range: 'bytes=0-0' } }).catch(() => null)
  if (!probe?.ok) throw new ApiError(probe?.status ?? 0, 'Файл этого фильма пока не загружен на сервер.')
  window.location.assign(url)
}
