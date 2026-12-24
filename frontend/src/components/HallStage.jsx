import { useEffect, useRef, useState } from 'react'
import { prefersCalm } from '../lib/motion.js'

export default function HallStage({ hall, movie, chosen, seatedAt, onToggle }) {
  const container = useRef(null)
  const scene = useRef(null)
  const latest = useRef(null)
  latest.current = { hall, chosen, seatedAt, onToggle }
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let isGone = false
    async function start() {
      const [{ createHallScene }] = await Promise.all([
        import('../three/hallScene.js'),
        document.fonts.load('800 40px "Unbounded Variable"', 'Ж'),
      ])
      if (isGone) return
      scene.current = createHallScene(container.current, {
        rows: hall.rows, seatsPerRow: hall.seatsPerRow, movie, calm: prefersCalm(),
        onSeat: (place) => latest.current.onToggle(place),
      })
      scene.current.setSeats(latest.current.hall.takenSeats, latest.current.chosen)
      scene.current.sitAt(latest.current.seatedAt)
    }
    start().catch(() => setFailed(true))
    return () => {
      isGone = true
      scene.current?.destroy()
      scene.current = null
    }
  }, [hall.rows, hall.seatsPerRow, movie.id])

  useEffect(() => { scene.current?.setSeats(hall.takenSeats, chosen) }, [hall, chosen])
  useEffect(() => { scene.current?.sitAt(seatedAt) }, [seatedAt])

  return failed ? null : <div className="hall" ref={container} aria-hidden="true" />
}
