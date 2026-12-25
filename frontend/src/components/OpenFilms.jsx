import { Link } from 'react-router-dom'
import { tilt } from '../lib/motion.js'
import { formatDuration } from '../lib/format.js'

const RETRY_MS = [1500, 4000]

/** При обрыве связи просим картинку ещё раз. Пока её нет, виден узор. */
function retryPicture({ currentTarget: image }) {
  image.style.visibility = 'hidden'
  const attempt = Number(image.dataset.attempt ?? 0)
  if (attempt >= RETRY_MS.length) return
  image.dataset.attempt = attempt + 1
  setTimeout(() => { if (image.isConnected) image.src = image.getAttribute('src') }, RETRY_MS[attempt])
}

/** Фильмы со свободной лицензией: можно смотреть сразу, даже если на сервере их нет. */
export default function OpenFilms({ films }) {
  return (
    <ul className="frames">
      {films.map((film) => (
        <li key={film.id}>
          <Link to={`/watch/${film.id}`}>
            <span className="frames__picture" {...tilt}>
              <img src={film.frameUrl} alt="" width="960" height="540" loading="lazy" referrerPolicy="no-referrer"
                onLoad={(event) => { event.currentTarget.style.visibility = '' }} onError={retryPicture} />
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
