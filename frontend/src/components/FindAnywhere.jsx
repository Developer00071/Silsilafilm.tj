import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { findMovies } from '../api/movies.js'
import { useAuth } from '../context/AuthContext.jsx'
import { MovieGrid } from './MovieCard.jsx'
import { Empty, Loader } from './States.jsx'

/** Поиск за пределами каталога. Запускаем по кнопке: у Кинопоиска есть дневной лимит запросов. */
export default function FindAnywhere({ title, onFound }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [movies, setMovies] = useState(null)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState(null)

  async function find() {
    if (!user) return navigate('/login', { state: { from: `${pathname}?search=${encodeURIComponent(title)}` } })
    setIsBusy(true)
    setError(null)
    try {
      setMovies(await findMovies(title))
      onFound?.()
    } catch (failure) {
      setError(failure.message)
    }
    setIsBusy(false)
  }

  return (
    <section className="find" aria-live="polite">
      {!movies && !isBusy && (
        <>
          <p>Нет нужного фильма? Поищем «{title}» во всём Кинопоиске.</p>
          <button className="button" onClick={find}>{user ? 'Искать в Кинопоиске' : 'Войти и искать'}</button>
        </>
      )}
      {isBusy && <Loader label="Ищем в Кинопоиске. Обычно это несколько секунд." />}
      {error && <p className="form-error">{error}</p>}
      {movies?.length === 0 && <Empty>В Кинопоиске такого фильма тоже нет. Проверьте название.</Empty>}
      {movies?.length > 0 && <><h2>Нашли в Кинопоиске</h2><MovieGrid movies={movies} /></>}
    </section>
  )
}
