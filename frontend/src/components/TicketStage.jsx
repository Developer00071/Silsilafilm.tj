import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatDateTime } from '../lib/format.js'
import { prefersCalm } from '../lib/motion.js'

/** Билет в 3D. showtimeId есть, пока сеанс не начался: тогда по билету можно войти в зал. */
export default function TicketStage({ ticket, isNew, showtimeId }) {
  const container = useRef(null)
  const scene = useRef(null)
  const navigate = useNavigate()
  const [isTorn, setIsTorn] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let isGone = false
    async function start() {
      const [{ createTicketScene }] = await Promise.all([
        import('../three/ticketScene.js'),
        document.fonts.load('800 40px "Unbounded Variable"', 'Ж'),
        document.fonts.load('500 40px "Golos Text Variable"', 'Ж'),
      ])
      if (!isGone) scene.current = createTicketScene(container.current, { ticket, isNew, calm: prefersCalm() })
    }
    start().catch(() => setFailed(true))
    return () => {
      isGone = true
      scene.current?.destroy()
      scene.current = null
    }
  }, [ticket, isNew])

  async function enter() {
    setIsTorn(true)
    await scene.current?.tear()
    navigate(`/showtimes/${showtimeId}`, { state: { visit: { row: ticket.row, seat: ticket.seat } } })
  }

  return (
    <div className="ticket-stage">
      {!failed && <div className="ticket-stage__canvas" ref={container} aria-hidden="true" />}
      <p><b>{ticket.movieTitle}</b>, {formatDateTime(ticket.startsAt)}, ряд {ticket.row}, место {ticket.seat}</p>
      {showtimeId && <button className="button" onClick={enter} disabled={isTorn}>Войти в зал</button>}
    </div>
  )
}
