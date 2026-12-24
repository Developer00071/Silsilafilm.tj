import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { prefersCalm } from '../lib/motion.js'

// Занавес открываем один раз за посещение, а не при каждом возврате на главную.
let wasShown = false

export default function HeroStage({ movies, onOpen }) {
  const container = useRef(null)
  const navigate = useNavigate()
  const [hovered, setHovered] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let destroy
    let isGone = false
    async function start() {
      const [{ createHeroScene }] = await Promise.all([
        import('../three/heroScene.js'),
        // Без шрифтов слово и афиши нарисуются системным шрифтом.
        document.fonts.load('900 40px "Unbounded Variable"', 'SЖ'),
        document.fonts.load('500 20px "Golos Text Variable"', 'Ж'),
      ])
      if (isGone) return
      const calm = prefersCalm()
      const intro = !wasShown && !calm
      destroy = createHeroScene(container.current, {
        movies, intro, calm, onHover: setHovered, onOpen, onPick: (movie) => navigate(`/movies/${movie.id}`),
      })
      wasShown = true
      if (!intro) onOpen()
    }
    start().catch(() => {
      // Нет WebGL: остаётся плоская афиша.
      setFailed(true)
      onOpen()
    })
    return () => {
      isGone = true
      destroy?.()
    }
  }, [movies])

  return (
    <>
      <div className="stage" ref={container} aria-hidden="true">
        {failed && <p className="stage__word">SILSILA</p>}
      </div>
      <p className="stage__caption" aria-hidden="true">
        {hovered && <><b>{hovered.title}</b> {hovered.releaseYear}</>}
      </p>
    </>
  )
}
