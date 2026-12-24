// Замена fetch для работы без backend. Включается через VITE_USE_MOCKS=true.
import { genres, movies, showtimes } from './data.js'

const DB_KEY = 'silsila.mock-db'
const load = () => JSON.parse(localStorage.getItem(DB_KEY)) ?? { users: [], tickets: [], favorites: {}, progress: {}, subscriptions: {} }
const save = (db) => localStorage.setItem(DB_KEY, JSON.stringify(db))

const reply = (status, data = null, message = 'OK', extra = {}) =>
  new Response(JSON.stringify({ statusCode: status, message, data, ...extra }), { status })

const PLANS = [{ id: 1, title: 'Месяц', months: 1, price: 30 }, { id: 2, title: 'Год', months: 12, price: 300 }]

const card = ({ originalTitle, description, backdropUrl, durationMinutes, trailerUrl, videoUrl, ...rest }) => rest
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const seedTaken = (id) => [[4, 5], [4, 6], [5, 3], [6, 7], [6, 8], [7, 4]].map(([row, seat]) => ({ row, seat: ((seat + id) % 10) + 1 }))
const takenSeats = (db, id) => [...seedTaken(id), ...db.tickets.filter((t) => t.showtimeId === id).map(({ row, seat }) => ({ row, seat }))]

export async function mockFetch(url, { method = 'GET', headers = {}, body } = {}) {
  const { pathname, searchParams } = new URL(url)
  const route = `${method} ${pathname}`
  const db = load()
  const user = db.users.find((u) => `Bearer mock-${u.id}` === headers.Authorization)
  const json = typeof body === 'string' ? JSON.parse(body) : null
  const id = Number(pathname.match(/\/(\d+)/)?.[1])
  await wait(pathname.startsWith('/api/ai') ? 1800 : 250)

  if (route === 'POST /api/auth/register' || route === 'POST /api/auth/login') {
    const email = json.email.trim().toLowerCase()
    let account = db.users.find((u) => u.email === email)
    if (route.endsWith('register')) {
      if (account) return reply(409, null, 'Этот email уже зарегистрирован')
      account = { id: db.users.length + 1, fullName: json.fullName.trim(), email, role: 'User' }
      db.users.push(account)
      save(db)
    }
    return account
      ? reply(200, { token: `mock-${account.id}`, user: account })
      : reply(401, null, 'Неверный email или пароль')
  }

  if (route === 'GET /api/genres') return reply(200, genres)
  if (route === 'GET /api/movies/new') return reply(200, movies.map(card))
  if (route === 'GET /api/movies') {
    const search = (searchParams.get('search') ?? '').toLowerCase()
    const genre = genres.find((g) => g.id === Number(searchParams.get('genreId')))?.name
    const found = movies.filter((m) =>
      `${m.title} ${m.originalTitle}`.toLowerCase().includes(search)
      && (!genre || m.genres.includes(genre))
      && (searchParams.get('onlineOnly') !== 'true' || m.isOnline))
    const pageSize = Number(searchParams.get('pageSize')) || 20
    const pageNumber = Number(searchParams.get('pageNumber')) || 1
    return reply(200, found.slice((pageNumber - 1) * pageSize, pageNumber * pageSize).map(card), 'OK',
      { pageNumber, pageSize, totalRecords: found.length, totalPages: Math.ceil(found.length / pageSize) })
  }
  if (method === 'GET' && /^\/api\/movies\/\d+$/.test(pathname)) {
    const movie = movies.find((m) => m.id === id)
    return movie ? reply(200, movie) : reply(404, null, 'Фильм не найден')
  }
  if (route === 'GET /api/showtimes') {
    const movieId = Number(searchParams.get('movieId'))
    return reply(200, showtimes.filter((s) => !movieId || s.movieId === movieId))
  }
  if (method === 'GET' && pathname.endsWith('/seats')) {
    const showtime = showtimes.find((s) => s.id === id)
    return showtime
      ? reply(200, { showtimeId: id, rows: 8, seatsPerRow: 10, price: showtime.price, takenSeats: takenSeats(db, id) })
      : reply(404, null, 'Сеанс не найден')
  }

  if (route === 'GET /api/subscriptions/plans') return reply(200, PLANS)

  if (!user) return reply(401, null, 'Нужно войти в аккаунт')

  db.subscriptions ??= {}
  const subscription = db.subscriptions[user.id]
  const isActive = new Date(subscription?.endsAt) > new Date()
  if (route === 'GET /api/subscriptions/my') return reply(200, isActive ? subscription : { isActive: false, planTitle: null, endsAt: null })
  if (route === 'POST /api/subscriptions') {
    if (isActive) return reply(409, null, 'Подписка уже действует')
    const plan = PLANS.find((item) => item.id === json.planId)
    const endsAt = new Date()
    endsAt.setMonth(endsAt.getMonth() + plan.months)
    db.subscriptions[user.id] = { isActive: true, planTitle: plan.title, endsAt: endsAt.toISOString() }
    save(db)
    return reply(200, db.subscriptions[user.id])
  }
  if (method === 'GET' && /^\/api\/movies\/\d+\/watch$/.test(pathname)) {
    const { videoUrl } = movies.find((m) => m.id === id) ?? {}
    if (!videoUrl) return reply(404, null, 'Этот фильм нельзя смотреть онлайн')
    return isActive ? reply(200, { videoUrl, downloadUrl: videoUrl }) : reply(403, null, 'Для просмотра нужна подписка')
  }

  if (route === 'GET /api/users/me') return reply(200, user)
  if (route === 'GET /api/tickets/my') return reply(200, db.tickets.filter((t) => t.userId === user.id))
  if (route === 'POST /api/tickets') {
    const showtime = showtimes.find((s) => s.id === json.showtimeId)
    const taken = takenSeats(db, json.showtimeId)
    if (json.seats.some((s) => taken.some((t) => t.row === s.row && t.seat === s.seat)))
      return reply(409, null, 'Место уже занято')
    const bought = json.seats.map((seat, i) => ({
      id: db.tickets.length + i + 1, userId: user.id, showtimeId: showtime.id,
      code: crypto.randomUUID().replaceAll('-', ''), movieTitle: showtime.movieTitle,
      hallName: showtime.hallName, startsAt: showtime.startsAt, price: showtime.price, ...seat,
    }))
    db.tickets.push(...bought)
    save(db)
    return reply(200, bought)
  }

  if (route === 'POST /api/movies/find')
    return reply(200, movies.filter((m) => `${m.title} ${m.originalTitle}`.toLowerCase().includes(json.title.toLowerCase())).slice(0, 5).map(card))

  const favorites = (db.favorites[user.id] ??= [])
  if (route === 'GET /api/favorites') return reply(200, movies.filter((m) => favorites.includes(m.id)).map(card))
  if (pathname.startsWith('/api/favorites/')) {
    db.favorites[user.id] = method === 'POST' ? [...new Set([...favorites, id])] : favorites.filter((f) => f !== id)
    save(db)
    return reply(200)
  }
  const progress = (db.progress[user.id] ??= {})
  if (pathname.startsWith('/api/watch-progress/')) {
    if (method === 'GET') return reply(200, progress[id] ?? { positionSeconds: 0, durationSeconds: 0 })
    progress[id] = json
    save(db)
    return reply(200)
  }

  if (route === 'POST /api/ai/recommend') {
    return reply(200, [
      { movie: card(movies[9]), reason: 'Пример ответа: тёплая история о дружбе.' },
      { movie: card(movies[7]), reason: 'Пример ответа: добрый фильм на вечер.' },
    ])
  }
  if (route === 'POST /api/ai/search-by-media') {
    return reply(200, [
      { title: 'Inception', year: 2010, confidence: 0.92, movie: card(movies[4]) },
      { title: 'Paprika', year: 2006, confidence: 0.31, movie: null },
    ])
  }
  return reply(404, null, 'Не найдено')
}
