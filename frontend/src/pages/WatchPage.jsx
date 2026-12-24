import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { USE_MOCKS } from '../api/config.js'
import { getProgress } from '../api/library.js'
import { getMovie } from '../api/movies.js'
import ImmersivePlayer from '../components/ImmersivePlayer.jsx'
import { Empty, Loaded } from '../components/States.jsx'
import { getOpenFilm, hasOpenCopy, withOpenCopy } from '../lib/openFilms.js'
import { useLoad } from '../lib/useLoad.js'
import { useTitle } from '../lib/useTitle.js'

// Свой ролик, чтобы показать погружение без backend и интернета.
const DEMO = { id: 0, title: 'Погружение: минута внутри фильма', videoUrl: '/demo/immersion.mp4', poster: '/demo/poster.jpg', isDemo: true, subtitles: { label: 'Русские', url: '/demo/immersion.ru.vtt' } }

export default function WatchPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const [failed, setFailed] = useState(false)
  // Если файла нет на нашем сервере, берём свободную копию фильма.
  const [useCopy, setUseCopy] = useState(USE_MOCKS)
  const state = useLoad(async (signal) => {
    if (id === 'demo') return { movie: DEMO, start: 0 }
    const open = getOpenFilm(id)
    if (open) return { movie: open, start: 0 }
    const [movie, progress] = await Promise.all([
      getMovie(id, signal),
      getProgress(id, signal).catch(() => ({ positionSeconds: 0 })),
    ])
    return { movie, start: progress.positionSeconds }
  }, [id])
  useTitle(state.data?.movie.title)
  const loaded = state.data?.movie
  const movie = useMemo(() => loaded && withOpenCopy(loaded, useCopy), [loaded, useCopy])
  const onFail = () => (!useCopy && hasOpenCopy(loaded) ? setUseCopy(true) : setFailed(true))

  return (
    <section className="watch">
      <Loaded state={state}>
        {({ start }) => movie && (
          <>
            {!movie.videoUrl && <Empty>Этот фильм нельзя посмотреть онлайн.</Empty>}
            {movie.videoUrl && failed && (
              <Empty action={<button className="button button--quiet" onClick={() => setFailed(false)}>Повторить</button>}>
                Видео не загрузилось. Проверьте интернет и попробуйте ещё раз.
              </Empty>
            )}
            {movie.videoUrl && !failed && (
              <ImmersivePlayer key={movie.videoUrl} movie={movie} start={start} canMark={params.has('mark')} onFail={onFail} />
            )}
            <header className="watch__head">
              <h1>{movie.title}</h1>
              {movie.isDemo
                ? <p>Шторм, потоп, бой и пожар. Включите звук и откройте на весь экран.</p>
                : movie.isOpen ? <p className="lead">{movie.description}</p> : <Link to={`/movies/${movie.id}`}>О фильме</Link>}
              {movie.credit && <p className="hint">{movie.credit}</p>}
            </header>
          </>
        )}
      </Loaded>
    </section>
  )
}
