import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import OpenFilms from '../components/OpenFilms.jsx'
import { Empty, Loaded } from '../components/States.jsx'
import { plural } from '../lib/format.js'
import { getLibrary, searchLibrary } from '../lib/library.js'
import { useLoad } from '../lib/useLoad.js'
import { useTitle } from '../lib/useTitle.js'

const PAGE = 24
const GENRES = ['комедия', 'ужасы', 'драма', 'фантастика', 'боевик', 'приключения', 'мелодрама', 'детектив', 'мультфильм', 'вестерн', 'документальный']

/** «Смотреть онлайн»: набрали название, нажали Enter и сразу смотрим. */
export default function OnlinePage() {
  useTitle('Смотреть онлайн')
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const genre = params.get('genre') ?? ''
  const [count, setCount] = useState(PAGE)
  const library = useLoad(getLibrary, [])
  const films = useMemo(() => {
    const inGenre = (library.data ?? []).filter((film) => !genre || film.genres.includes(genre))
    return searchLibrary(inGenre, query)
  }, [library.data, query, genre])

  function update(name, value) {
    setCount(PAGE)
    setParams((current) => {
      const next = new URLSearchParams(current)
      value ? next.set(name, value) : next.delete(name)
      return next
    }, { replace: true })
  }
  function submit(event) {
    event.preventDefault()
    if (query.trim() && films[0]) navigate(`/watch/${films[0].id}`)
  }

  return (
    <section className="section section--page library">
      <h1>Смотреть онлайн</h1>
      <p className="lead">Напишите название и нажмите Enter: фильм сразу откроется в 3D-зале. Бесплатно и без регистрации.</p>
      <form className="library__search" role="search" onSubmit={submit}>
        <input type="search" value={query} onChange={(event) => update('q', event.target.value)}
          placeholder="Например, Чаплин или Носферату" aria-label="Название фильма" autoComplete="off" enterKeyHint="go" />
        <button className="button" disabled={!query.trim() || !films.length}>Смотреть</button>
      </form>
      <div className="chips" role="group" aria-label="Жанр">
        <button aria-pressed={!genre} onClick={() => update('genre', '')}>Все жанры</button>
        {GENRES.map((name) => (
          <button key={name} aria-pressed={genre === name} onClick={() => update('genre', genre === name ? '' : name)}>{name}</button>
        ))}
      </div>
      <Loaded state={library} label="Открываем библиотеку">
        {() => films.length === 0 ? (
          <Empty action={<Link className="button button--quiet" to={`/movies?search=${encodeURIComponent(query)}`}>Искать в каталоге</Link>}>
            В бесплатной библиотеке такого фильма нет. Новые фильмы нельзя показывать бесплатно без разрешения автора.
          </Empty>
        ) : (
          <>
            <p className="hint" role="status">{plural(films.length, 'фильм', 'фильма', 'фильмов')}</p>
            <OpenFilms films={films.slice(0, count)} />
            {films.length > count && <button className="button button--quiet library__more" onClick={() => setCount(count + PAGE)}>Показать ещё</button>}
          </>
        )}
      </Loaded>
    </section>
  )
}
