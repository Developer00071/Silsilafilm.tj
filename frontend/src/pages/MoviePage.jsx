import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getFavorites, setFavorite } from '../api/library.js'
import { downloadMovie, getMovie } from '../api/movies.js'
import { getMySubscription } from '../api/subscription.js'
import { getShowtimes } from '../api/tickets.js'
import Poster from '../components/Poster.jsx'
import Showtimes from '../components/Showtimes.jsx'
import { Empty, Loaded } from '../components/States.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { formatDuration } from '../lib/format.js'
import { tilt } from '../lib/motion.js'
import { useLoad } from '../lib/useLoad.js'
import { useTitle } from '../lib/useTitle.js'

function FavoriteButton({ movie }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const favorites = useLoad(async (signal) => (user ? getFavorites(signal) : []), [user?.id])
  const [choice, setChoice] = useState(null)
  const [error, setError] = useState(null)
  const isFavorite = choice ?? Boolean(favorites.data?.some((item) => item.id === movie.id))

  async function toggle() {
    if (!user) return navigate('/login', { state: { from: `/movies/${movie.id}` } })
    setChoice(!isFavorite)
    setError(null)
    try {
      await setFavorite(movie, !isFavorite)
    } catch (failure) {
      setChoice(isFavorite)
      setError(failure.message)
    }
  }

  return (
    <>
      <button className="button button--quiet" aria-pressed={isFavorite} onClick={toggle}>
        {isFavorite ? 'Убрать из избранного' : 'В избранное'}
      </button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </>
  )
}

/** Кнопки онлайн-фильма. Без подписки ведут на выбор тарифа. */
function WatchButtons({ movie }) {
  const { user } = useAuth()
  const subscription = useLoad(getMySubscription, [user?.id])
  const [error, setError] = useState(null)
  const [isBusy, setIsBusy] = useState(false)

  if (!subscription.data?.isActive)
    return <Link className="button" to="/subscription" state={{ back: `/watch/${movie.id}` }}>Смотреть по подписке</Link>

  async function download() {
    setIsBusy(true)
    setError(null)
    await downloadMovie(movie.id).catch((failure) => setError(failure.message))
    setIsBusy(false)
  }

  return (
    <>
      <Link className="button" to={`/watch/${movie.id}`}>Смотреть</Link>
      <button className="button button--quiet" disabled={isBusy} onClick={download}>Скачать</button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </>
  )
}

export default function MoviePage() {
  const { id } = useParams()
  const movie = useLoad((signal) => getMovie(id, signal), [id])
  const showtimes = useLoad((signal) => getShowtimes({ movieId: id }, signal), [id])
  const [isTrailerOpen, setIsTrailerOpen] = useState(false)
  useTitle(movie.data?.title)

  return (
    <Loaded state={movie}>
      {(data) => (
        <>
          <section className="movie">
            <div className="movie__glow" aria-hidden="true"><Poster movie={{ ...data, posterUrl: data.backdropUrl ?? data.posterUrl }} /></div>
            <div className="movie__poster" {...tilt}><Poster movie={data} alt={`Постер фильма «${data.title}»`} /></div>
            <div className="movie__text">
              <h1>{data.title}</h1>
              {data.originalTitle && data.originalTitle !== data.title && <p className="movie__original">{data.originalTitle}</p>}
              <p className="facts">
                {data.rating > 0 && <span className="rating" aria-label={`Рейтинг ${data.rating}`}>{data.rating.toFixed(1)}</span>}
                {data.releaseYear && <span>{data.releaseYear}</span>}
                {data.durationMinutes && <span>{formatDuration(data.durationMinutes)}</span>}
                <span>{data.genres.join(', ')}</span>
              </p>
              <p className="lead">{data.description}</p>
              <div className="actions">
                {data.videoUrl && <WatchButtons movie={data} />}
                {!data.videoUrl && showtimes.data?.length > 0 && <a className="button" href="#showtimes">Купить билет</a>}
                <FavoriteButton movie={data} />
              </div>
            </div>
          </section>

          {data.trailerUrl && (
            <section className="section">
              <h2>Трейлер</h2>
              <div className="trailer">
                {isTrailerOpen
                  ? <iframe src={`${data.trailerUrl}?autoplay=1`} title={`Трейлер: ${data.title}`} allow="autoplay; fullscreen; encrypted-media" allowFullScreen />
                  : <button onClick={() => setIsTrailerOpen(true)}><span className="button">Включить трейлер</span></button>}
              </div>
            </section>
          )}

          <section className="section" id="showtimes">
            <h2>Сеансы в кино</h2>
            <Loaded state={showtimes} empty={<Empty>На этот фильм сеансов пока нет.</Empty>}>
              {(items) => <Showtimes items={items} />}
            </Loaded>
          </section>
        </>
      )}
    </Loaded>
  )
}
