import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { USE_MOCKS } from '../api/config.js'
import { getProgress } from '../api/library.js'
import { getWatchableMovie } from '../api/movies.js'
import { getMySubscription } from '../api/subscription.js'
import ImmersivePlayer from '../components/ImmersivePlayer.jsx'
import Paywall from '../components/Paywall.jsx'
import { Empty, Loaded } from '../components/States.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { getOpenFilm, hasOpenCopy, withOpenCopy } from '../lib/openFilms.js'
import { getLibraryFilm, isLibraryId } from '../lib/library.js'
import { useLoad } from '../lib/useLoad.js'
import { useTitle } from '../lib/useTitle.js'

// Свой ролик, чтобы показать погружение без backend и интернета.
const DEMO = { id: 0, title: 'Погружение: минута внутри фильма', videoUrl: '/demo/immersion.mp4', poster: '/demo/poster.jpg', isDemo: true, subtitles: { label: 'Русские', url: '/demo/immersion.ru.vtt' } }

export default function WatchPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const [failed, setFailed] = useState(false)
  // Если файла нет на нашем сервере, берём свободную копию фильма.
  const [useCopy, setUseCopy] = useState(USE_MOCKS)
  const state = useLoad(async (signal) => {
    if (id === 'demo') return { movie: DEMO, start: 0 }
    // Библиотека бесплатная, подписка для неё не нужна.
    if (isLibraryId(id)) {
      const film = await getLibraryFilm(id)
      if (!film) throw new Error('Такого фильма в библиотеке нет.')
      return { movie: film, start: 0 }
    }
    const open = getOpenFilm(id)
    if (open) {
      const { isActive } = await getMySubscription(signal)
      return { movie: { ...open, isLocked: !isActive }, start: 0 }
    }
    const [movie, progress] = await Promise.all([
      getWatchableMovie(id, signal),
      getProgress(id, signal).catch(() => ({ positionSeconds: 0 })),
    ])
    return { movie, start: progress.positionSeconds }
  }, [id, user?.id])
  useTitle(state.data?.movie.title)
  const loaded = state.data?.movie
  const movie = useMemo(() => loaded && (loaded.isLocked ? loaded : withOpenCopy(loaded, useCopy)), [loaded, useCopy])
  const onFail = () => (!useCopy && hasOpenCopy(loaded) ? setUseCopy(true) : setFailed(true))

  return (
    <section className="watch">
      <Loaded state={state}>
        {({ start }) => movie && (
          <>
            {movie.isLocked && <Paywall movie={movie} />}
            {!movie.isLocked && !movie.videoUrl && <Empty>Этот фильм нельзя посмотреть онлайн.</Empty>}
            {!movie.isLocked && movie.videoUrl && failed && (
              <Empty action={<button className="button button--quiet" onClick={() => setFailed(false)}>Повторить</button>}>
                Видео не загрузилось. Проверьте интернет и попробуйте ещё раз.
              </Empty>
            )}
            {!movie.isLocked && movie.videoUrl && !failed && (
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
