import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getGenres, getMovies } from '../api/movies.js'
import FindAnywhere from '../components/FindAnywhere.jsx'
import { MovieGrid } from '../components/MovieCard.jsx'
import OpenFilms from '../components/OpenFilms.jsx'
import { OPEN_ANIME, OPEN_FILMS, OPEN_HORROR } from '../lib/openFilms.js'
import { Empty, Loaded } from '../components/States.jsx'
import { plural } from '../lib/format.js'
import { useLoad } from '../lib/useLoad.js'
import { useTitle } from '../lib/useTitle.js'

// С двух букв: так же проверяет сервер.
const MIN_FIND_LENGTH = 2

const findOpen = (search) => OPEN_FILMS.filter((film) =>
  `${film.title} ${film.originalTitle}`.toLowerCase().includes(search.toLowerCase()))

export default function MoviesPage() {
  useTitle('Фильмы')
  // Фильтры живут в адресе: работают кнопка «Назад» и ссылка другу.
  const [params, setParams] = useSearchParams()
  const search = params.get('search') ?? ''
  const genreId = params.get('genre') ?? ''
  const onlineOnly = params.get('online') === '1'
  const page = Number(params.get('page')) || 1
  const [text, setText] = useState(search)

  const openFilms = search ? findOpen(search) : []

  const genres = useLoad(getGenres, [])
  const movies = useLoad(
    (signal) => getMovies({ search, genreId, onlineOnly, pageNumber: page }, signal),
    [search, genreId, onlineOnly, page])

  function update(changes, options) {
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('page')
      for (const [name, value] of Object.entries(changes)) value ? next.set(name, value) : next.delete(name)
      return next
    }, options)
  }

  useEffect(() => {
    if (text.trim() === search) return
    const timer = setTimeout(() => update({ search: text.trim() }, { replace: true }), 350)
    return () => clearTimeout(timer)
  }, [text])

  function reset() {
    setText('')
    setParams({})
  }

  return (
    <section className="section section--page">
      <h1>Фильмы</h1>
      <div className="filters">
        <input type="search" value={text} onChange={(event) => setText(event.target.value)}
          placeholder="Название фильма" aria-label="Поиск по названию" />
        <label className="switch">
          <input type="checkbox" checked={onlineOnly} onChange={(event) => update({ online: event.target.checked && '1' })} />
          Можно смотреть онлайн
        </label>
        {genres.data && (
          <div className="chips" role="group" aria-label="Жанр">
            <button aria-pressed={!genreId} onClick={() => update({ genre: '' })}>Все жанры</button>
            {genres.data.map((genre) => (
              <button key={genre.id} aria-pressed={genreId === String(genre.id)}
                onClick={() => update({ genre: genreId === String(genre.id) ? '' : genre.id })}>{genre.name}</button>
            ))}
          </div>
        )}
      </div>

      <Loaded state={movies}>
        {({ data, totalRecords, totalPages }) => data.length === 0 ? (
          <Empty action={<button className="button button--quiet" onClick={reset}>Сбросить фильтры</button>}>
            {onlineOnly ? 'Среди онлайн-фильмов такого нет. Снимите галочку или сбросьте фильтры.' : 'В нашем каталоге такого фильма нет.'}
          </Empty>
        ) : (
          <div className={movies.loading ? 'is-updating' : ''}>
            <p className="hint" role="status">{plural(totalRecords, 'фильм', 'фильма', 'фильмов')}</p>
            <MovieGrid movies={data} />
            {totalPages > 1 && (
              <nav className="pages" aria-label="Страницы">
                <button className="button button--quiet" disabled={page <= 1} onClick={() => update({ page: page - 1 })}>Назад</button>
                <span>{page} из {totalPages}</span>
                <button className="button button--quiet" disabled={page >= totalPages} onClick={() => update({ page: page + 1 })}>Дальше</button>
              </nav>
            )}
          </div>
        )}
      </Loaded>

      {openFilms.length > 0 && <><h2>Открытые фильмы онлайн</h2><OpenFilms films={openFilms} /></>}
      {search.length >= MIN_FIND_LENGTH && <FindAnywhere key={search} title={search} />}

      {!search && (
        <>
          <h2>Аниме онлайн</h2>
          <OpenFilms films={OPEN_ANIME} />
          <h2>Ужасы онлайн</h2>
          <OpenFilms films={OPEN_HORROR} />
        </>
      )}
    </section>
  )
}
