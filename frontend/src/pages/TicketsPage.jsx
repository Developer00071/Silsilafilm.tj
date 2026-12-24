import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getMyTickets, getShowtimes } from '../api/tickets.js'
import { Empty, Loaded } from '../components/States.jsx'
import TicketStage from '../components/TicketStage.jsx'
import { formatDay, formatPrice, formatTime } from '../lib/format.js'
import { tilt } from '../lib/motion.js'
import { useLoad } from '../lib/useLoad.js'
import { useTitle } from '../lib/useTitle.js'

const newestFirst = (a, b) => new Date(b.startsAt) - new Date(a.startsAt) || b.id - a.id

export default function TicketsPage() {
  useTitle('Мои билеты')
  const { state } = useLocation()
  const tickets = useLoad(getMyTickets, [])
  const showtimes = useLoad((signal) => getShowtimes({}, signal), [])
  const [shownId, setShownId] = useState(null)
  // Сервер не присылает номер сеанса в билете, поэтому ищем его по залу и времени.
  const showtimeOf = (ticket) => showtimes.data?.find((item) =>
    item.hallName === ticket.hallName && item.movieTitle === ticket.movieTitle && +new Date(item.startsAt) === +new Date(ticket.startsAt))?.id
  const newest = state?.bought > 0 && tickets.data?.toSorted((a, b) => b.id - a.id)[0]
  const shown = tickets.data?.find((ticket) => ticket.id === shownId) ?? newest

  function show(ticket) {
    setShownId(ticket.id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <section className="section section--page">
      <h1>Мои билеты</h1>
      {state?.bought > 0 && <p className="notice" role="status">Билеты куплены. Покажите код на входе в зал.</p>}
      {shown && <TicketStage key={shown.id} ticket={shown} isNew={shown === newest} showtimeId={showtimeOf(shown)} />}
      <Loaded state={tickets} empty={
        <Empty action={<Link className="button" to="/movies">Выбрать фильм</Link>}>Билетов пока нет.</Empty>
      }>
        {(items) => (
          <ul className="tickets">
            {items.toSorted(newestFirst).map((ticket) => (
              <li key={ticket.id} className={`ticket ${new Date(ticket.startsAt) < new Date() ? 'ticket--past' : ''}`} {...tilt}>
                <div className="ticket__main">
                  <h2>{ticket.movieTitle}</h2>
                  <p>{formatDay(ticket.startsAt)}, {formatTime(ticket.startsAt)}<br />{ticket.hallName}, {formatPrice(ticket.price)}</p>
                  <p className="ticket__code">{ticket.code.slice(0, 8)}</p>
                  <button className="ticket__show" onClick={() => show(ticket)}>Показать в 3D</button>
                </div>
                <dl className="ticket__place">
                  <div><dt>Ряд</dt><dd>{ticket.row}</dd></div>
                  <div><dt>Место</dt><dd>{ticket.seat}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </section>
  )
}
