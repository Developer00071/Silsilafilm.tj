import { useEffect, useRef, useState } from 'react'
import { canReadVideo, videoSrc } from '../api/config.js'
import { closeAudio } from '../immersion/director.js'
import { getScenes, sceneAt } from '../immersion/scenes.js'
import { prefersCalm } from '../lib/motion.js'

const TEST_REEL = '/demo/immersion.mp4'

export default function HallStage({ hall, movie, chosen, seatedAt, onToggle, onStandUp }) {
  const container = useRef(null)
  const video = useRef(null)
  const scene = useRef(null)
  const latest = useRef(null)
  const [failed, setFailed] = useState(false)
  const [hovered, setHovered] = useState(null)
  const [isDark, setIsDark] = useState(false)
  // Фильм показываем, если он есть и его можно вывести в 3D, иначе проверочный ролик зала.
  const [src, setSrc] = useState(movie.videoUrl && canReadVideo(movie.videoUrl) ? movie.videoUrl : TEST_REEL)
  latest.current = { hall, chosen, seatedAt, onToggle, isDark, scenes: getScenes(src) }

  useEffect(() => {
    let isGone = false
    async function start() {
      const [{ createHallScene }] = await Promise.all([
        import('../three/hallScene.js'),
        document.fonts.load('800 40px "Unbounded Variable"', 'Ж'),
      ])
      if (isGone) return
      scene.current = createHallScene(container.current, {
        rows: hall.rows, seatsPerRow: hall.seatsPerRow, movie, video: video.current, calm: prefersCalm(),
        onSeat: (place) => latest.current.onToggle(place), onHover: setHovered, onEffect: () => {},
        getState() {
          const { isDark, scenes } = latest.current
          const effect = scenes.length ? sceneAt(scenes, video.current.currentTime)?.effect ?? null : undefined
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
    if (!seatedAt) setIsDark(false)
  }, [seatedAt])
  useEffect(() => {
    scene.current?.setDark(isDark)
    if (isDark) video.current.play().catch(() => {})
    else video.current.pause()
  }, [isDark, src])

  function toggleDark() {
    scene.current?.startAudio()
    setIsDark(!isDark)
  }

  if (failed) return null
  return (
    <div className="hall">
      <div className="hall__canvas" ref={container} aria-hidden="true" />
      <video ref={video} src={videoSrc(src)} crossOrigin="anonymous" loop playsInline preload="metadata" hidden
        onError={() => src !== TEST_REEL && setSrc(TEST_REEL)} />
      <div className="hall__bar">
        <p aria-live="polite">
          {hovered && !seatedAt ? <b>Ряд {hovered.row}, место {hovered.seat}</b>
            : seatedAt ? <><b>Ряд {seatedAt.row}, место {seatedAt.seat}</b> Потяните, чтобы осмотреться</>
              : 'Нажмите на кресло, и вы в него сядете'}
        </p>
        {seatedAt && (
          <>
            <button className="button button--quiet" onClick={toggleDark}>
              {isDark ? 'Включить свет' : src === TEST_REEL ? 'Погасить свет и включить тестовый ролик' : 'Погасить свет и включить фильм'}
            </button>
            <button className="button button--quiet" onClick={onStandUp}>Другое место</button>
          </>
        )}
      </div>
    </div>
  )
}
