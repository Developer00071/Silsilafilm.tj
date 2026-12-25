import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { canReadSession, videoSrc } from '../api/config.js'
import { saveProgress } from '../api/library.js'
import { closeAudio } from '../immersion/director.js'
import { EFFECTS, clearScenes, getScenes, saveScenes, sceneAt } from '../immersion/scenes.js'
import { formatClock } from '../lib/format.js'
import { prefersCalm } from '../lib/motion.js'
import { loadSubtitles, subtitleAt } from '../lib/subtitles.js'
import { useIntro } from '../lib/useIntro.js'
import { createWorldSound } from '../immersion/worldSound.js'
import { WORLDS, worldOf } from '../lib/worlds.js'
import SeatMap from './SeatMap.jsx'
import WorldStage from './WorldStage.jsx'
import { describeSound } from '../immersion/hallSound.js'

// Wikimedia иногда отвечает «слишком много запросов», через пару секунд видео открывается.
const RETRY_MS = 2000
const RETRIES = 10
const SAVE_EVERY_MS = 10_000
const LEVELS = { off: ['Выключено', 0], soft: ['Мягко', 0.55], full: ['Полностью', 1] }
// Место зрителя в 3D-зале плеера
const HALL = { rows: 7, seatsPerRow: 10 }
const EMPTY_HALL = { ...HALL, takenSeats: [] }
const BEST_SEAT = { row: 5, seat: 5 }
const SUBTITLES_KEY = 'silsila.subtitles'
const LEVEL_KEY = 'silsila.immersion'

export default function ImmersivePlayer({ movie, start, canMark, onFail }) {
  const stage = useRef(null)
  const hall = useRef(null)
  const frame = useRef(null)
  const glow = useRef(null)
  const video = useRef(null)
  const engine = useRef(null)
  const idleTimer = useRef(0)

  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isFull, setIsFull] = useState(false)
  const [isIdle, setIsIdle] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [level, setLevel] = useState(() => localStorage.getItem(LEVEL_KEY) ?? (prefersCalm() ? 'soft' : 'full'))
  const canRead = canReadSession(movie)
  const [view, setView] = useState('hall')
  const [choice, setChoice] = useState('auto')
  const [active, setActive] = useState(null)
  const sceneKey = movie.sceneKey ?? movie.videoUrl
  const [scenes, setScenes] = useState(() => getScenes(sceneKey))
  const [place, setPlace] = useState(BEST_SEAT)
  const [isSeating, setIsSeating] = useState(false)
  const [isSettings, setIsSettings] = useState(false)
  const [isHd, setIsHd] = useState(false)
  const [cues, setCues] = useState([])
  const [hasSubtitles, setHasSubtitles] = useState(() => localStorage.getItem(SUBTITLES_KEY) !== 'off')
  const intro = useIntro(movie)
  // Куда вернуться, когда видео загрузится: сохранённое место или кадр до смены качества.
  const resume = useRef({ at: start, isPlaying: false })
  const hasStarted = useRef(false)
  const retries = useRef(0)
  const retryTimer = useRef(0)
  // Перед фильмом тот же <video> показывает трейлер: так Safari не требует второго нажатия для звука.
  const [isTrailer, setIsTrailer] = useState(false)
  const [note, setNote] = useState(null)
  // «Войти в фильм»: null - зритель в зале, { kind, hallView } - в мире фильма.
  const [world, setWorld] = useState(null)
  const [isEntering, setIsEntering] = useState(false)
  const worldSound = useRef(null)
  const wasPlaying = useRef(false)

  const latest = useRef(null)
  latest.current = { level, choice, scenes, togglePlay, isPlaying, place, isTrailer }

  useEffect(() => localStorage.setItem(LEVEL_KEY, level), [level])
  useEffect(() => localStorage.setItem(SUBTITLES_KEY, hasSubtitles ? 'on' : 'off'), [hasSubtitles])
  useEffect(() => {
    if (!movie.subtitles) return
    const controller = new AbortController()
    // Без субтитров фильм всё равно можно смотреть.
    loadSubtitles(movie.subtitles.url, controller.signal).then(setCues, () => {})
    return () => controller.abort()
  }, [movie])

  useEffect(() => {
    let isGone = false
    const common = {
      video: video.current,
      onEffect: setActive,
      getState() {
        const { level, choice, scenes, isTrailer } = latest.current
        const scene = sceneAt(scenes, video.current?.currentTime ?? 0)
        return {
          strength: LEVELS[level][1],
          // Мягкий режим и настройка «меньше движения» убирают дрожь и вспышки.
          calm: level === 'soft' || prefersCalm(),
          // Без разметки эффекты сами не включаются: угадывание по кадру (undefined) ошибается, его выбирают вручную.
          effect: isTrailer ? null : choice === 'guess' ? undefined : choice !== 'auto' ? choice : scene?.effect ?? null,
        }
      },
    }
    async function openHall() {
      const [{ createHallScene }] = await Promise.all([
        import('../three/hallScene.js'),
        document.fonts.load('800 40px "Unbounded Variable"', 'Ж'),
      ])
      if (isGone) return
      engine.current = createHallScene(hall.current, {
        ...common, ...HALL, movie, canRead, calm: prefersCalm(), introCanvas: () => intro.canvas.current, isIntro: () => intro.isRunning.current,
        onSeat() {}, onTap: () => latest.current.togglePlay(),
      })
      engine.current.setSeats([], [])
      engine.current.sitAt(latest.current.place)
      engine.current.setDark(latest.current.isPlaying || intro.isRunning.current)
    }
    async function openFrame() {
      const { createImmersion } = await import('../three/immersionScene.js')
      if (isGone) return
      engine.current = createImmersion({
        ...common, stage: stage.current, frame: frame.current, glow: glow.current, canRead,
      })
    }
    // Без WebGL остаётся обычный плеер.
    if (view === 'hall') openHall().catch((error) => {
      console.warn('3D-зал не открылся, показываю крупный план', error)
      if (!isGone) setView('frame')
    })
    else openFrame().catch(() => {})
    return () => {
      isGone = true
      engine.current?.destroy()
      engine.current = null
    }
  }, [movie, view, canRead])

  useEffect(() => { engine.current?.setDark?.(isPlaying || intro.isIntro) }, [isPlaying, intro.isIntro])
  useEffect(() => { engine.current?.sitAt?.(place) }, [place])

  useEffect(() => {
    const element = video.current
    return () => {
      clearTimeout(retryTimer.current)
      worldSound.current?.close()
      element.pause()
      closeAudio(element)
    }
  }, [])

  useEffect(() => {
    if (movie.isDemo || movie.isOpen) return
    const element = video.current
    const save = () => {
      if (latest.current.isTrailer || !element.duration || element.currentTime < 1) return
      // Досмотрели: в следующий раз начинаем сначала.
      saveProgress(movie.id, element.ended ? 0 : element.currentTime, element.duration).catch(() => {})
    }
    const timer = setInterval(() => !element.paused && save(), SAVE_EVERY_MS)
    element.addEventListener('pause', save)
    return () => {
      clearInterval(timer)
      element.removeEventListener('pause', save)
      save()
    }
  }, [movie])

  useEffect(() => {
    const onChange = () => setIsFull(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      clearTimeout(idleTimer.current)
    }
  }, [])

  // Панель прячется, когда мышь не двигается.
  function wake() {
    setIsIdle(false)
    clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(() => setIsIdle(true), 2600)
  }

  function togglePlay() {
    const element = video.current
    engine.current?.startAudio()
    if (intro.isRunning.current) return intro.skip()
    if (!element.paused) element.pause()
    else if (!hasStarted.current && element.currentTime < 1) {
      hasStarted.current = true
      // Safari разрешает звук, только если play() вызван прямо при нажатии.
      if (movie.trailer) flushSync(() => setIsTrailer(true))
      element.play().catch(() => {})
      if (!movie.trailer) {
        element.pause()
        showTitle()
      }
    } else {
      hasStarted.current = true
      element.play().catch(() => {})
    }
    wake()
  }
  function onError() {
    if (isTrailer) return endTrailer()
    if (!movie.videoUrl.startsWith('https:') || retries.current >= RETRIES) return onFail()
    retries.current += 1
    resume.current.at = time || resume.current.at
    retryTimer.current = setTimeout(() => {
      resume.current.isPlaying = hasStarted.current && !intro.isRunning.current
      video.current.load()
    }, RETRY_MS)
  }
  async function enterWorld() {
    // Зал ещё загружается
    if (!engine.current?.enterScreen || isEntering) return
    // Звук разрешён только при нажатии, поэтому готовим его сразу.
    worldSound.current = createWorldSound()
    wasPlaying.current = !video.current.paused
    setIsSettings(false)
    setIsSeating(false)
    setIsEntering(true)
    const { current } = engine
    await current.enterScreen()
    if (engine.current !== current) return
    const kind = worldOf(movie.genres)
    const hallView = current.snapshot()
    current.setAsleep(true)
    video.current.pause()
    worldSound.current?.play(kind, isMuted)
    setWorld({ kind, hallView })
    setIsEntering(false)
  }
  function changeWorld(kind) {
    setWorld({ ...world, kind })
    worldSound.current?.play(kind, isMuted)
  }
  function leaveWorld() {
    worldSound.current?.close()
    worldSound.current = null
    setWorld(null)
    engine.current?.setAsleep(false)
    engine.current?.sitAt(place)
    if (wasPlaying.current) video.current.play().catch(() => {})
    stage.current?.focus({ preventScroll: true })
  }
  function takeSeat(seat) {
    setPlace(seat)
    setIsSeating(false)
    stage.current?.focus({ preventScroll: true })
  }
  const showTitle = () => intro.start(() => video.current.play().catch(() => {}))
  /** Пока идёт титр, фильм успевает загрузиться. */
  function endTrailer() {
    video.current.pause()
    resume.current = { at: 0, isPlaying: false }
    setTime(0)
    setIsTrailer(false)
    showTitle()
  }
  function changeQuality(value) {
    const element = video.current
    resume.current = { at: element.currentTime, isPlaying: !element.paused }
    setIsHd(value)
  }
  const seek = (value) => {
    video.current.currentTime = value
    setTime(value)
  }
  const toggleFull = () =>
    document.fullscreenElement ? document.exitFullscreen() : stage.current.requestFullscreen?.()

  function onKeyDown(event) {
    wake()
    if (event.target.matches('select, input, button') && event.key === ' ') return
    if (event.target.matches('select, input') && event.key.startsWith('Arrow')) return
    const actions = {
      ' ': togglePlay, f: toggleFull, а: toggleFull,
      ArrowRight: () => seek(Math.min(duration, video.current.currentTime + 10)),
      ArrowLeft: () => seek(Math.max(0, video.current.currentTime - 10)),
    }
    if (!actions[event.key] || event.metaKey || event.ctrlKey) return
    event.preventDefault()
    actions[event.key]()
  }

  function mark(effect) {
    const now = Math.round(video.current.currentTime * 10) / 10
    const next = scenes
      .map((scene) => (now > scene.from && now < scene.to ? { ...scene, to: now } : scene))
      .filter((scene) => scene.from !== now)
    if (effect) {
      const following = next.filter((scene) => scene.from > now).map((scene) => scene.from)
      next.push({ from: now, to: Math.min(...following, Math.round(duration * 10) / 10), effect })
    }
    next.sort((a, b) => a.from - b.from)
    setScenes(next)
    saveScenes(sceneKey, next)
  }
  async function copyMarks() {
    const text = `'${sceneKey}': ${JSON.stringify(scenes)},`
    setNote(await navigator.clipboard.writeText(text).then(
      () => 'Разметка скопирована. Вставьте её в src/immersion/scenes.js.',
      () => text))
  }

  return (
    <>
      <div className={`cinema cinema--${view} ${canRead ? '' : 'cinema--window'} ${isPlaying && isIdle && !isSettings && !isSeating ? 'cinema--idle' : ''}`} ref={stage}
        role="group" aria-label={`Плеер: ${movie.title}`} tabIndex={-1} onKeyDown={onKeyDown} onPointerMove={wake}>
        {view === 'hall' && <div className="cinema__hall" ref={hall} aria-hidden="true" />}
        <canvas className="cinema__glow" ref={glow} width="32" height="18" aria-hidden="true" />
        <div className="cinema__frame" ref={frame}>
          <video ref={video} src={videoSrc(isTrailer ? movie.trailer.url : isHd ? movie.hdUrl : movie.videoUrl)} poster={movie.poster} playsInline preload="auto" onClick={togglePlay}
            crossOrigin={canRead ? 'anonymous' : undefined}
            onError={onError}
            onEnded={() => isTrailer && endTrailer()}
            onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)}
            onVolumeChange={(event) => setIsMuted(event.currentTarget.muted)}
            onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
            onLoadedMetadata={(event) => {
              const element = event.currentTarget
              setDuration(element.duration)
              retries.current = 0
              if (isTrailer) return
              const { at, isPlaying } = resume.current
              if (at > 0 && at < element.duration - 5) element.currentTime = at
              if (isPlaying) element.play().catch(() => {})
            }} />
          <canvas className="cinema__intro" ref={intro.canvas} hidden={!intro.isIntro} aria-hidden="true" />
        </div>

        {hasSubtitles && isPlaying && !isTrailer && !intro.isIntro && subtitleAt(cues, time) && <p className="cinema__caption">{subtitleAt(cues, time)}</p>}
        {isTrailer && <p className="cinema__label">Трейлер: {movie.trailer.title}</p>}
        {isTrailer && <button className="cinema__skip button button--quiet" onClick={endTrailer}>Пропустить трейлер</button>}
        {intro.isIntro && <button className="cinema__skip button button--quiet" onClick={intro.skip}>Пропустить заставку</button>}
        {isEntering && <div className="cinema__pass" aria-hidden="true" />}
        {!isPlaying && !intro.isIntro && !isEntering && !world && (
          <div className="cinema__start">
            <button className="button" onClick={togglePlay}>{time > 0 ? 'Продолжить' : 'Смотреть'}</button>
            {view === 'hall' && <button className="button button--quiet" onClick={() => setIsSeating(true)}>Выбрать место</button>}
          </div>
        )}
        <p className="hidden" role="status">{active ? `Эффект погружения: ${EFFECTS[active]}` : ''}</p>

        {isSeating && view === 'hall' && (
          <div className="cinema__seats" role="dialog" aria-label="Выбор места">
            <header><h2>Где вы сядете?</h2><button className="link" onClick={() => setIsSeating(false)}>Закрыть</button></header>
            <SeatMap hall={EMPTY_HALL} chosen={[place]} onToggle={takeSeat} hasLegend={false} />
          </div>
        )}
        {isSettings && (
          <div className="cinema__settings">
          <label>Вид
            <select value={view} onChange={(event) => setView(event.target.value)}>
              <option value="hall">В зале</option>
              <option value="frame">Крупный план</option>
            </select>
          </label>
          {cues.length > 0 && (
            <label>Субтитры
              <select value={hasSubtitles ? 'on' : 'off'} onChange={(event) => setHasSubtitles(event.target.value === 'on')}>
                <option value="on">{movie.subtitles.label}</option>
                <option value="off">Выключены</option>
              </select>
            </label>
          )}
          {movie.hdUrl && !isTrailer && (
            <label>Качество
              <select value={isHd ? 'hd' : 'sd'} onChange={(event) => changeQuality(event.target.value === 'hd')}>
                <option value="sd">Обычное</option>
                <option value="hd">Full HD</option>
              </select>
            </label>
          )}
          <label>Погружение
            <select value={level} onChange={(event) => setLevel(event.target.value)}>
              {Object.entries(LEVELS).map(([value, [label]]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Сцена
            <select value={choice} onChange={(event) => setChoice(event.target.value)} disabled={level === 'off'}>
              <option value="auto">{active && choice === 'auto' ? `Авто: ${EFFECTS[active].toLowerCase()}` : 'Авто'}</option>
              <option value="guess">Угадывать по кадру</option>
              {Object.entries(EFFECTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          </div>
        )}
        <div className="cinema__bar" inert={isEntering || Boolean(world)}>
          <div className="timeline">
            <div className="timeline__scenes" aria-hidden="true">
              {duration > 0 && !isTrailer && scenes.map((scene) => (
                <i key={scene.from} className={`is-${scene.effect}`}
                  style={{ left: `${(scene.from / duration) * 100}%`, width: `${((scene.to - scene.from) / duration) * 100}%` }} />
              ))}
            </div>
            <input type="range" min="0" max={duration || 1} step="0.1" value={time} aria-label="Перемотка"
              aria-valuetext={formatClock(time)} onChange={(event) => seek(Number(event.target.value))} />
          </div>
          <button onClick={togglePlay}>{isPlaying ? 'Пауза' : 'Играть'}</button>
          <span className="cinema__time">{formatClock(time)} / {formatClock(duration)}</span>
          <button onClick={() => { video.current.muted = !isMuted }}>{isMuted ? 'Включить звук' : 'Без звука'}</button>
          {view === 'hall' && (
            <button aria-expanded={isSeating} title={canRead ? describeSound(place, HALL) : undefined}
              onClick={() => { setIsSeating(!isSeating); setIsSettings(false) }}>Ряд {place.row}, место {place.seat}</button>
          )}
          {view === 'hall' && !isTrailer && !intro.isIntro && <button className="cinema__enter" onClick={enterWorld} title={WORLDS[worldOf(movie.genres)]}>Войти в фильм</button>}
          <button aria-expanded={isSettings} onClick={() => { setIsSettings(!isSettings); setIsSeating(false) }}>Настройки</button>
          <button onClick={toggleFull}>{isFull ? 'Свернуть' : 'На весь экран'}</button>
        </div>
        {world && <WorldStage {...world} onChange={changeWorld} onExit={leaveWorld} onFail={leaveWorld} />}
      </div>

      {canMark && (
        <section className="marker">
          <h2>Разметка сцен</h2>
          <p>Включите фильм и нажмите эффект, когда сцена началась, и «Конец сцены», когда она закончилась.</p>
          <div className="chips">
            {Object.entries(EFFECTS).map(([value, label]) => <button key={value} onClick={() => mark(value)}>{label}</button>)}
            <button onClick={() => mark(null)}>Конец сцены</button>
          </div>
          <ul>
            {scenes.map((scene) => (
              <li key={scene.from}>{formatClock(scene.from)} – {formatClock(scene.to)} {EFFECTS[scene.effect]}</li>
            ))}
          </ul>
          <div className="actions">
            <button className="button" onClick={copyMarks} disabled={!scenes.length}>Скопировать разметку</button>
            <button className="button button--quiet"
              onClick={() => { clearScenes(sceneKey); setScenes(getScenes(sceneKey)) }}>Отменить мои правки</button>
          </div>
          {note && <p role="status">{note}</p>}
        </section>
      )}
    </>
  )
}
