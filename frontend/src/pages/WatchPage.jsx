import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { getProgress } from '../api/library.js'
import { getMovie } from '../api/movies.js'
import ImmersivePlayer from '../components/ImmersivePlayer.jsx'
import { Empty, Loaded } from '../components/States.jsx'
import { useLoad } from '../lib/useLoad.js'
import { useTitle } from '../lib/useTitle.js'

// Свой ролик, чтобы показать погружение без backend и интернета.
const DEMO = { id: 0, title: 'Погружение: минута внутри фильма', videoUrl: '/demo/immersion.mp4', poster: '/demo/poster.jpg', isDemo: true }

export default function WatchPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const [failed, setFailed] = useState(false)
  const state = useLoad(async (signal) => {
    if (id === 'demo') return { movie: DEMO, start: 0 }
    const [movie, progress] = await Promise.all([
      getMovie(id, signal),
      getProgress(id, signal).catch(() => ({ positionSeconds: 0 })),
    ])
    return { movie, start: progress.positionSeconds }
  }, [id])
  useTitle(state.data?.movie.title)

  return (
    <section className="watch">
      <Loaded state={state}>
        {({ movie, start }) => (
          <>
            {!movie.videoUrl && <Empty>Этот фильм нельзя посмотреть онлайн.</Empty>}
            {movie.videoUrl && failed && (
              <Empty action={<button className="button button--quiet" onClick={() => setFailed(false)}>Повторить</button>}>
                Видео не загрузилось. Возможно, файла ещё нет на сервере.
              </Empty>
            )}
            {movie.videoUrl && !failed && (
              <ImmersivePlayer movie={movie} start={start} canMark={params.has('mark')} onFail={() => setFailed(true)} />
            )}
            <header className="watch__head">
              <h1>{movie.title}</h1>
              {movie.isDemo
                ? <p>Шторм, потоп, бой и пожар. Включите звук и откройте на весь экран.</p>
                : <Link to={`/movies/${movie.id}`}>О фильме</Link>}
            </header>
          </>
        )}
      </Loaded>
    </section>
  )
}
