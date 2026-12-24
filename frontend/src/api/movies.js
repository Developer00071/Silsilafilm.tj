import { getData, request } from './client.js'
import { API_URL, HAS_DOWNLOAD, HAS_NEW_MOVIES, fileUrl } from './config.js'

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
export const getGenres = (signal) => getData('/api/genres', { signal })

export const downloadUrl = (movie) =>
  HAS_DOWNLOAD ? `${API_URL}/api/movies/${movie.id}/download` : fileUrl(movie.videoUrl)
