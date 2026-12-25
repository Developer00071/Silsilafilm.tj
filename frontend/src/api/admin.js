import { getData, request } from './client.js'

export const getStats = (signal) => getData('/api/admin/stats', { signal })
export const getShowtimes = (signal) => getData('/api/admin/showtimes', { signal })
export const getHalls = (signal) => getData('/api/halls', { signal })
export const getUsers = ({ search, pageNumber }, signal) =>
  request(`/api/admin/users?${new URLSearchParams({ search, pageNumber })}`, { signal })

export const setAdmin = (userId, isAdmin) => request(`/api/admin/users/${userId}/role`, { method: 'PUT', body: { isAdmin } })
export const updateMovie = (id, movie) => request(`/api/admin/movies/${id}`, { method: 'PUT', body: movie })
export const deleteMovie = (id) => request(`/api/admin/movies/${id}`, { method: 'DELETE' })
export const importMovies = (count) => getData('/api/movies/import', { method: 'POST', body: { count } })
export const createShowtime = (showtime) => request('/api/showtimes', { method: 'POST', body: showtime })
export const deleteShowtime = (id) => request(`/api/admin/showtimes/${id}`, { method: 'DELETE' })
