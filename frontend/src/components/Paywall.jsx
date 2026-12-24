import { Link, useLocation } from 'react-router-dom'
import Poster from './Poster.jsx'

/** Показываем вместо плеера, если подписки нет. */
export default function Paywall({ movie }) {
  const { pathname } = useLocation()
  return (
    <div className="paywall">
      <div className="paywall__back" aria-hidden="true">
        {movie.frameUrl ? <img src={movie.frameUrl} alt="" referrerPolicy="no-referrer" /> : <Poster movie={{ ...movie, posterUrl: movie.backdropUrl ?? movie.posterUrl }} />}
      </div>
      <h2>Этот фильм доступен по подписке</h2>
      <p>Оформите её один раз и смотрите все онлайн-фильмы без ограничений.</p>
      <div className="actions">
        <Link className="button" to="/subscription" state={{ back: pathname }}>Выбрать подписку</Link>
        <Link className="button button--quiet" to="/watch/demo">Попробовать бесплатно</Link>
      </div>
    </div>
  )
}
