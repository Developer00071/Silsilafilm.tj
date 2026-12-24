import { Link, useLocation } from 'react-router-dom'
import { getMyTickets } from '../api/tickets.js'
import { Empty, Loaded } from '../components/States.jsx'
import { formatDay, formatPrice, formatTime } from '../lib/format.js'
import { tilt } from '../lib/motion.js'
import { useLoad } from '../lib/useLoad.js'
import { useTitle } from '../lib/useTitle.js'

export default function TicketsPage() {
  useTitle('Мои билеты')
  const { state } = useLocation()
  const tickets = useLoad(getMyTickets, [])

  return (
    <section className="section section--page">
      <h1>Мои билеты</h1>
      {state?.bought > 0 && <p className="notice" role="status">Билеты куплены. Покажите код на входе в зал.</p>}
      <Loaded state={tickets} empty={
        <Empty action={<Link className="button" to="/movies">Выбрать фильм</Link>}>Билетов пока нет.</Empty>
      }>
        {(items) => (
          <ul className="tickets">
            {items.toSorted((a, b) => new Date(b.startsAt) - new Date(a.startsAt) || b.id - a.id).map((ticket) => (
              <li key={ticket.id} className={`ticket ${new Date(ticket.startsAt) < new Date() ? 'ticket--past' : ''}`} {...tilt}>
                <div className="ticket__main">
                  <h2>{ticket.movieTitle}</h2>
                  <p>{formatDay(ticket.startsAt)}, {formatTime(ticket.startsAt)}<br />{ticket.hallName}, {formatPrice(ticket.price)}</p>
                  <p className="ticket__code">{ticket.code.slice(0, 8)}</p>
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
