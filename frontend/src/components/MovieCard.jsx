import { Link } from 'react-router-dom'
import { tilt } from '../lib/motion.js'
import Poster from './Poster.jsx'

export default function MovieCard({ movie, children }) {
  return (
    <article className="card">
      <Link to={`/movies/${movie.id}`} className="card__link">
        <span className="card__tilt" {...tilt}><Poster movie={movie} /></span>
        <h3>{movie.title}</h3>
      </Link>
      <p className="card__meta">
        {movie.releaseYear && <span>{movie.releaseYear}</span>}
        {movie.rating > 0 && <span className="rating" aria-label={`Рейтинг ${movie.rating}`}>{movie.rating.toFixed(1)}</span>}
        {movie.isOnline && <span className="online">Онлайн</span>}
      </p>
      {children}
    </article>
  )
}

export const MovieGrid = ({ movies }) => (
  <div className="grid">{movies.map((movie) => <MovieCard key={movie.id} movie={movie} />)}</div>
)
