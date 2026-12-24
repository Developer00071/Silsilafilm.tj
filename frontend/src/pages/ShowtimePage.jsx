import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../api/client.js'
import { getMovie } from '../api/movies.js'
import { buyTickets, getSeats, getShowtimes } from '../api/tickets.js'
import HallStage from '../components/HallStage.jsx'
import SeatMap, { isSame } from '../components/SeatMap.jsx'
import { Loaded } from '../components/States.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { formatDateTime, formatPrice, plural } from '../lib/format.js'
import { useLoad } from '../lib/useLoad.js'
import { useTitle } from '../lib/useTitle.js'

const MAX_SEATS = 6

export default function ShowtimePage() {
  useTitle('Выбор места')
  const id = Number(useParams().id)
  const { user } = useAuth()
  const navigate = useNavigate()
  // Выбор не теряется, пока человек входит в аккаунт.
  const carried = useLocation().state?.chosen ?? []
  const [chosen, setChosen] = useState(carried)
  const [seatedAt, setSeatedAt] = useState(carried.at(-1) ?? null)
  const [error, setError] = useState(null)
  const [isBusy, setIsBusy] = useState(false)

  const info = useLoad(async (signal) => {
    const showtime = (await getShowtimes({}, signal)).find((item) => item.id === id)
    if (!showtime) throw new ApiError(404, 'Сеанс уже начался или его отменили. Выберите другое время.')
    return { showtime, movie: await getMovie(showtime.movieId, signal) }
  }, [id])
  const seats = useLoad((signal) => getSeats(id, signal), [id])

  function toggle(place) {
    setError(null)
    if (chosen.some(isSame(place))) {
      const rest = chosen.filter((item) => !isSame(place)(item))
      setChosen(rest)
      setSeatedAt(rest.at(-1) ?? null)
    } else if (chosen.length >= MAX_SEATS) {
      setError(`За один раз можно купить не больше ${MAX_SEATS} мест.`)
    } else {
      setChosen([...chosen, place])
      setSeatedAt(place)
    }
  }

  async function buy() {
    if (!user) return navigate('/login', { state: { from: `/showtimes/${id}`, chosen } })
    setIsBusy(true)
    setError(null)
    try {
      await buyTickets(id, chosen)
      navigate('/tickets', { state: { bought: chosen.length } })
    } catch (failure) {
      setError(failure.message)
      setIsBusy(false)
      if (failure.status === 409) {
        // Пока выбирали, место купили: показываем свежую схему.
        setChosen([])
        setSeatedAt(null)
        seats.reload()
      }
    }
  }

  return (
    <Loaded state={info}>
      {({ showtime, movie }) => (
        <section className="booking">
          <header className="booking__head">
            <h1>{showtime.movieTitle}</h1>
            <p>{formatDateTime(showtime.startsAt)}, {showtime.hallName}. <Link to={`/movies/${movie.id}`}>О фильме</Link></p>
          </header>
          <Loaded state={seats}>
            {(hall) => (
              <>
                <div className="booking__stage">
                  <HallStage hall={hall} movie={movie} chosen={chosen} seatedAt={seatedAt} onToggle={toggle} />
                  <p className="booking__view">
                    {seatedAt
                      ? <><span>Вид с места: ряд {seatedAt.row}, место {seatedAt.seat}</span><button className="link" onClick={() => setSeatedAt(null)}>Показать весь зал</button></>
                      : <span>Выберите место, и камера сядет на него</span>}
                  </p>
                </div>
                <div className="booking__side">
                  <SeatMap hall={hall} chosen={chosen} onToggle={toggle} />
                  <div className="booking__total">
                    <p>
                      {chosen.length
                        ? <><b>{formatPrice(chosen.length * hall.price)}</b> {plural(chosen.length, 'билет', 'билета', 'билетов')}</>
                        : <>Один билет стоит {formatPrice(hall.price)}</>}
                    </p>
                    <button className="button" disabled={!chosen.length || isBusy} onClick={buy}>
                      {isBusy ? 'Покупаем' : user || !chosen.length ? 'Купить' : 'Войти и купить'}
                    </button>
                    {error && <p className="form-error" role="alert">{error}</p>}
                  </div>
                </div>
              </>
            )}
          </Loaded>
        </section>
      )}
    </Loaded>
  )
}
