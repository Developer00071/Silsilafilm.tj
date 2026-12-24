import { useEffect, useRef, useState } from 'react'
import { canReadVideo, videoSrc } from '../api/config.js'
import { saveProgress } from '../api/library.js'
import { closeAudio } from '../immersion/director.js'
import { EFFECTS, clearScenes, getScenes, saveScenes, sceneAt } from '../immersion/scenes.js'
import { formatClock } from '../lib/format.js'
import { prefersCalm } from '../lib/motion.js'

const SAVE_EVERY_MS = 10_000
const LEVELS = { off: ['Выключено', 0], soft: ['Мягко', 0.55], full: ['Полностью', 1] }
// Место зрителя в 3D-зале плеера
const HALL = { rows: 7, seatsPerRow: 10 }
const MY_SEAT = { row: 5, seat: 5 }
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
  // В зале видео рисует WebGL, поэтому нужен доступ к кадрам.
  const canUseHall = canReadVideo(movie.videoUrl)
  const [view, setView] = useState(canUseHall ? 'hall' : 'frame')
  const [choice, setChoice] = useState('auto')
  const [active, setActive] = useState(null)
  const [scenes, setScenes] = useState(() => getScenes(movie.videoUrl))
  const [note, setNote] = useState(null)

  const latest = useRef(null)
  latest.current = { level, choice, scenes, togglePlay, isPlaying }

  useEffect(() => localStorage.setItem(LEVEL_KEY, level), [level])

  useEffect(() => {
    let isGone = false
    const common = {
      video: video.current,
      onEffect: setActive,
      getState() {
        const { level, choice, scenes } = latest.current
        const scene = sceneAt(scenes, video.current?.currentTime ?? 0)
        return {
          strength: LEVELS[level][1],
          // Мягкий режим и настройка «меньше движения» убирают дрожь и вспышки.
          calm: level === 'soft' || prefersCalm(),
          effect: choice !== 'auto' ? choice : scenes.length ? scene?.effect ?? null : undefined,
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
        ...common, ...HALL, movie, calm: prefersCalm(), onSeat() {}, onTap: () => latest.current.togglePlay(),
      })
      engine.current.setSeats([], [])
      engine.current.sitAt(MY_SEAT)
      engine.current.setDark(latest.current.isPlaying)
    }
    async function openFrame() {
      const { createImmersion } = await import('../three/immersionScene.js')
      if (isGone) return
      engine.current = createImmersion({
        ...common, stage: stage.current, frame: frame.current, glow: glow.current, canRead: canUseHall,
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
  }, [movie, view, canUseHall])

  useEffect(() => { engine.current?.setDark?.(isPlaying) }, [isPlaying])

  useEffect(() => {
    const element = video.current
    return () => {
      element.pause()
      closeAudio(element)
    }
  }, [])

  useEffect(() => {
    if (movie.isDemo) return
    const element = video.current
    const save = () => {
      if (!element.duration || element.currentTime < 1) return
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
    if (element.paused) element.play().catch(() => {})
    else element.pause()
    wake()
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
    saveScenes(movie.videoUrl, next)
  }
  async function copyMarks() {
    const text = `'${movie.videoUrl}': ${JSON.stringify(scenes)},`
    setNote(await navigator.clipboard.writeText(text).then(
      () => 'Разметка скопирована. Вставьте её в src/immersion/scenes.js.',
      () => text))
  }

  return (
    <>
      <div className={`cinema cinema--${view} ${isPlaying && isIdle ? 'cinema--idle' : ''}`} ref={stage}
        role="group" aria-label={`Плеер: ${movie.title}`} tabIndex={-1} onKeyDown={onKeyDown} onPointerMove={wake}>
        {view === 'hall' && <div className="cinema__hall" ref={hall} aria-hidden="true" />}
        <canvas className="cinema__glow" ref={glow} width="32" height="18" aria-hidden="true" />
        <div className="cinema__frame" ref={frame}>
          <video ref={video} src={videoSrc(movie.videoUrl)} poster={movie.poster} playsInline preload="auto" onClick={togglePlay}
            crossOrigin={canReadVideo(movie.videoUrl) ? 'anonymous' : undefined}
            onError={onFail}
            onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)}
            onVolumeChange={(event) => setIsMuted(event.currentTarget.muted)}
            onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
            onLoadedMetadata={(event) => {
              const element = event.currentTarget
              setDuration(element.duration)
              if (start > 0 && start < element.duration - 5) element.currentTime = start
            }} />
        </div>

        {!isPlaying && (
          <button className="cinema__start button" onClick={togglePlay}>{time > 0 ? 'Продолжить' : 'Смотреть'}</button>
        )}
        <p className="hidden" role="status">{active ? `Эффект погружения: ${EFFECTS[active]}` : ''}</p>

        <div className="cinema__bar">
          <div className="timeline">
            <div className="timeline__scenes" aria-hidden="true">
              {duration > 0 && scenes.map((scene) => (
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
          {canUseHall && (
            <label>Вид
              <select value={view} onChange={(event) => setView(event.target.value)}>
                <option value="hall">В зале</option>
                <option value="frame">Крупный план</option>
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
              {Object.entries(EFFECTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button onClick={toggleFull}>{isFull ? 'Свернуть' : 'На весь экран'}</button>
        </div>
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
              onClick={() => { clearScenes(movie.videoUrl); setScenes(getScenes(movie.videoUrl)) }}>Отменить мои правки</button>
          </div>
          {note && <p role="status">{note}</p>}
        </section>
      )}
    </>
  )
}
