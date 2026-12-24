import { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { USE_MOCKS, canReadSession, videoSrc } from '../api/config.js'
import { closeAudio } from '../immersion/director.js'
import { describeSound } from '../immersion/hallSound.js'
import { getScenes, sceneAt } from '../immersion/scenes.js'
import { prefersCalm } from '../lib/motion.js'
import { hasOpenCopy, withOpenCopy } from '../lib/openFilms.js'
import { youtubePlayerUrl } from '../lib/trailer.js'
import { useIntro } from '../lib/useIntro.js'

const TEST_REEL = '/demo/immersion.mp4'
// Камера успевает долететь до кресла
const AUTO_START_MS = 4200

export default function HallStage({ hall, movie: film, autoStart = false, chosen, seatedAt, onToggle, onStandUp }) {
  const container = useRef(null)
  const video = useRef(null)
  const scene = useRef(null)
  const latest = useRef(null)
  const movie = useMemo(() => withOpenCopy(film, USE_MOCKS && Boolean(film.videoUrl)), [film])
  // Нет файла на сервере - берём свободную копию, нет и её - проверочный ролик.
  const spare = hasOpenCopy(film) && withOpenCopy(film, true).videoUrl
  // Сам фильм показывать нельзя (идёт только в кино или нет подписки) - на экране зала его трейлер с YouTube.
  const youtube = movie.videoUrl ? null : youtubePlayerUrl(movie.trailerUrl)
  const trailerFrame = useRef(null)
  const canRead = !youtube && (!movie.videoUrl || canReadSession(movie))
  const intro = useIntro(movie)
  const hasStarted = useRef(false)
  const [isTrailer, setIsTrailer] = useState(false)
  const [failed, setFailed] = useState(false)
  const [hovered, setHovered] = useState(null)
  const [isDark, setIsDark] = useState(false)
  // Фильма нет - проверочный ролик зала.
  const [src, setSrc] = useState(movie.videoUrl || TEST_REEL)
  latest.current = { hall, chosen, seatedAt, onToggle, isDark, scenes: getScenes(src === movie.videoUrl ? movie.sceneKey ?? src : src), isTrailer, toggleDark }

  useEffect(() => {
    let isGone = false
    async function start() {
      const [{ createHallScene }] = await Promise.all([
        import('../three/hallScene.js'),
        document.fonts.load('800 40px "Unbounded Variable"', 'Ж'),
      ])
      if (isGone) return
      scene.current = createHallScene(container.current, {
        rows: hall.rows, seatsPerRow: hall.seatsPerRow, movie, video: video.current, trailerFrame: trailerFrame.current, canRead, calm: prefersCalm(),
        onSeat: (place) => latest.current.onToggle(place), onHover: setHovered, onEffect: () => {},
        introCanvas: () => intro.canvas.current, isIntro: () => intro.isRunning.current,
        getState() {
          const { isDark, scenes, isTrailer } = latest.current
          const effect = isTrailer || youtube ? null : sceneAt(scenes, video.current.currentTime)?.effect ?? null
          return { strength: isDark ? 1 : 0, calm: prefersCalm(), effect }
        },
      })
      scene.current.setSeats(latest.current.hall.takenSeats, latest.current.chosen)
      if (latest.current.seatedAt) scene.current.sitAt(latest.current.seatedAt)
    }
    const element = video.current
    start().catch(() => setFailed(true))
    return () => {
      isGone = true
      scene.current?.destroy()
      scene.current = null
      element.pause()
      closeAudio(element)
    }
  }, [hall.rows, hall.seatsPerRow, movie.id])

  useEffect(() => { scene.current?.setSeats(hall.takenSeats, chosen) }, [hall, chosen])
  useEffect(() => {
    scene.current?.sitAt(seatedAt)
    if (!seatedAt) {
      intro.cancel()
      setIsDark(false)
    }
  }, [seatedAt])
  useEffect(() => {
    scene.current?.setDark(isDark)
    if (youtube) return
    if (isDark && !intro.isRunning.current) video.current.play().catch(() => {})
    else video.current.pause()
  }, [isDark, src])

  function toggleDark() {
    if (youtube) return setIsDark(!isDark)
    scene.current?.startAudio()
    if (isDark) intro.cancel()
    else if (!hasStarted.current) {
      hasStarted.current = true
      // Safari разрешает звук, только если play() вызван прямо при нажатии.
      if (movie.trailer) flushSync(() => setIsTrailer(true))
      video.current.play().catch((error) => {
        // По билету сеанс начинается без нажатия, и Safari может это запретить. Тогда ждём кнопку «Начать сеанс».
        if (error.name !== 'NotAllowedError') return
        intro.cancel()
        hasStarted.current = false
        setIsTrailer(false)
        setIsDark(false)
      })
      if (!movie.trailer) {
        video.current.pause()
        showTitle()
      }
    }
    setIsDark(!isDark)
  }
  const showTitle = () => intro.start(() => video.current.play().catch(() => {}))
  function endTrailer() {
    video.current.pause()
    setIsTrailer(false)
    showTitle()
  }
  // Пришли по билету: сеанс начинается сам.
  useEffect(() => {
    if (!autoStart) return
    const timer = setTimeout(() => !latest.current.isDark && !hasStarted.current && latest.current.toggleDark(), AUTO_START_MS)
    return () => clearTimeout(timer)
  }, [autoStart])

  if (failed) return null
  return (
    <div className={`hall ${canRead ? '' : 'hall--window'} ${youtube ? 'hall--youtube' : ''}`}>
      <div className="hall__canvas" ref={container} aria-hidden="true" />
      <video ref={video} src={videoSrc(isTrailer ? movie.trailer.url : src)} crossOrigin={canRead ? 'anonymous' : undefined} loop={!isTrailer} playsInline preload="metadata" hidden={canRead}
        onEnded={() => isTrailer && endTrailer()}
        onError={() => isTrailer ? endTrailer() : src !== TEST_REEL && setSrc(spare && src !== spare ? spare : TEST_REEL)} />
      {youtube && (
        <div className="hall__trailer" ref={trailerFrame}>
          {isDark && <iframe src={youtube} title={`Трейлер: ${movie.title}`} allow="autoplay; encrypted-media" referrerPolicy="strict-origin-when-cross-origin" />}
        </div>
      )}
      <canvas ref={intro.canvas} hidden />
      {isDark && youtube && <p className="cinema__label">Трейлер: {movie.title}</p>}
      {isDark && isTrailer && <p className="cinema__label">Трейлер: {movie.trailer.title}</p>}
      {isDark && isTrailer && <button className="cinema__skip button button--quiet" onClick={endTrailer}>Пропустить трейлер</button>}
      {intro.isIntro && <button className="cinema__skip button button--quiet" onClick={intro.skip}>Пропустить заставку</button>}
      <div className="hall__bar">
        <p aria-live="polite">
          {hovered && !seatedAt ? <b>Ряд {hovered.row}, место {hovered.seat}</b>
            : seatedAt ? <><b>Ряд {seatedAt.row}, место {seatedAt.seat}</b> {canRead && `Отсюда ${describeSound(seatedAt, hall)}. `}Потяните, чтобы осмотреться</>
              : 'Нажмите на кресло, и вы в него сядете'}
        </p>
        {seatedAt && (
          <>
            <button className="button button--quiet" onClick={toggleDark}>
              {isDark ? 'Включить свет' : youtube ? 'Смотреть трейлер' : src === TEST_REEL ? 'Начать сеанс (тестовый ролик)' : 'Начать сеанс'}
            </button>
            <button className="button button--quiet" onClick={onStandUp}>Другое место</button>
          </>
        )}
      </div>
    </div>
  )
}
