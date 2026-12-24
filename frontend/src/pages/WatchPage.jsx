import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fileUrl } from '../api/config.js'
import { getProgress, saveProgress } from '../api/library.js'
import { getMovie } from '../api/movies.js'
import { Empty, Loaded } from '../components/States.jsx'
import { useLoad } from '../lib/useLoad.js'
import { useTitle } from '../lib/useTitle.js'

const SAVE_EVERY_MS = 10_000

function Player({ movie, start }) {
  const video = useRef(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const element = video.current
    if (!element) return
    const save = () => {
      if (!element.duration || element.currentTime < 1) return
      // Досмотрели: в следующий раз начинаем сначала.
      const position = element.ended ? 0 : element.currentTime
      saveProgress(movie.id, position, element.duration).catch(() => {})
    }
    const timer = setInterval(() => !element.paused && save(), SAVE_EVERY_MS)
    element.addEventListener('pause', save)
    return () => {
      clearInterval(timer)
      element.removeEventListener('pause', save)
      save()
    }
  }, [movie.id, failed])

  if (failed) {
    return <Empty action={<button className="button button--quiet" onClick={() => setFailed(false)}>Повторить</button>}>
      Видео не загрузилось. Возможно, файла ещё нет на сервере.
    </Empty>
  }
  return (
    <video ref={video} src={fileUrl(movie.videoUrl)} controls autoPlay playsInline onError={() => setFailed(true)}
      onLoadedMetadata={(event) => {
        const { duration } = event.currentTarget
        if (start > 0 && start < duration - 5) event.currentTarget.currentTime = start
      }} />
  )
}

export default function WatchPage() {
  const { id } = useParams()
  const state = useLoad(async (signal) => {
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
            <h1>{movie.title}</h1>
            {movie.videoUrl
              ? <Player movie={movie} start={start} />
              : <Empty>Этот фильм нельзя посмотреть онлайн.</Empty>}
            <Link to={`/movies/${movie.id}`}>О фильме</Link>
          </>
        )}
      </Loaded>
    </section>
  )
}
