import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getMovies } from '../api/movies.js'
import { Empty, Loaded } from '../components/States.jsx'
import { buildChain, neighbours } from '../lib/chain.js'
import { prefersCalm } from '../lib/motion.js'
import { OPEN_FILMS, withOpenCopy } from '../lib/openFilms.js'
import { useLoad } from '../lib/useLoad.js'
import { useTitle } from '../lib/useTitle.js'

function Chain({ movies }) {
  const container = useRef(null)
  const scene = useRef(null)
  const links = useMemo(() => buildChain(movies), [movies])
  const [current, setCurrent] = useState(0)
  const movie = movies[current]
  const first = useRef(current)

  useEffect(() => {
    let isGone = false
    async function start() {
      const [{ createChainScene }] = await Promise.all([
        import('../three/chainScene.js'),
        document.fonts.load('800 40px "Unbounded Variable"', 'Ж'),
      ])
      if (isGone) return
      scene.current = createChainScene(container.current, { movies, links, start: first.current, calm: prefersCalm(), onPick: setCurrent })
    }
    // Без WebGL остаётся список связей справа.
    start().catch((error) => console.warn('3D-цепь не открылась', error))
    return () => {
      isGone = true
      scene.current?.destroy()
      scene.current = null
    }
  }, [movies, links])
  useEffect(() => { scene.current?.flyTo(current) }, [current])

  return (
    <section className="chain">
      <div className="chain__canvas" ref={container} aria-hidden="true" />
      <div className="chain__panel">
        <h1>Цепь фильмов</h1>
        <div aria-live="polite">
          <h2>{movie.title}</h2>
          <p className="hint">{[movie.releaseYear, movie.genres.join(', ')].filter(Boolean).join('. ')}</p>
        </div>
        <div className="actions">
          {movie.isOnline && <Link className="button" to={`/watch/${movie.id}`}>Смотреть</Link>}
          {!movie.isOpen && <Link className={movie.isOnline ? 'button button--quiet' : 'button'} to={`/movies/${movie.id}`}>О фильме</Link>}
        </div>
        <h3>Дальше по цепи</h3>
        <ul>
          {neighbours(links, current).map(({ index, shared }) => (
            <li key={index}><button onClick={() => setCurrent(index)}><b>{movies[index].title}</b>{shared.join(', ')}</button></li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function ChainPage() {
  useTitle('Цепь фильмов')
  const state = useLoad(async (signal) => [...(await getMovies({ pageSize: 30 }, signal)).data.map((movie) => withOpenCopy(movie, false)), ...OPEN_FILMS], [])
  return (
    <Loaded state={state} empty={<Empty>В каталоге пока нет фильмов.</Empty>}>
      {(movies) => <Chain movies={movies} />}
    </Loaded>
  )
}
