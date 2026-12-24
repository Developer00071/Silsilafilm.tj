import { Link } from 'react-router-dom'
import { formatDay, formatPrice, formatTime, groupBy } from '../lib/format.js'

export default function Showtimes({ items, withTitle = false }) {
  return (
    <div className="showtimes">
      {groupBy(items, (item) => formatDay(item.startsAt)).map(([day, list]) => (
        <section key={day}>
          <h3>{day}</h3>
          <ul>
            {list.map((item) => (
              <li key={item.id}>
                <Link to={`/showtimes/${item.id}`}>
                  <time dateTime={item.startsAt}>{formatTime(item.startsAt)}</time>
                  <span>{withTitle && <b>{item.movieTitle}</b>}{item.hallName}, {formatPrice(item.price)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
