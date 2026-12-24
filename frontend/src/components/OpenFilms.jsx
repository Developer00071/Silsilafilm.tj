import { Link } from 'react-router-dom'
import { tilt } from '../lib/motion.js'
import { formatDuration } from '../lib/format.js'

/** Фильмы со свободной лицензией: можно смотреть сразу, даже если на сервере их нет. */
export default function OpenFilms({ films }) {
  return (
    <ul className="frames">
      {films.map((film) => (
        <li key={film.id}>
          <Link to={`/watch/${film.id}`}>
            <span className="frames__picture" {...tilt}>
              <img src={film.frameUrl} alt="" width="960" height="540" loading="lazy" referrerPolicy="no-referrer"
                onError={(event) => { event.currentTarget.style.visibility = 'hidden' }} />
              <span className="frames__play" aria-hidden="true">Смотреть</span>
            </span>
            <h3>{film.title}</h3>
          </Link>
          <p className="card__meta"><span>{film.releaseYear}</span><span>{formatDuration(film.durationMinutes)}</span></p>
        </li>
      ))}
    </ul>
  )
}
