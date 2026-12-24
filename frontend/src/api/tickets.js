import { getData } from './client.js'

export function getShowtimes({ movieId, date } = {}, signal) {
  const query = new URLSearchParams()
  if (movieId) query.set('movieId', movieId)
  if (date) query.set('date', date)
  return getData(`/api/showtimes?${query}`, { signal })
}

export const getSeats = (showtimeId, signal) => getData(`/api/showtimes/${showtimeId}/seats`, { signal })
export const buyTickets = (showtimeId, seats) =>
  getData('/api/tickets', { method: 'POST', body: { showtimeId, seats } })
export const getMyTickets = (signal) => getData('/api/tickets/my', { signal })
