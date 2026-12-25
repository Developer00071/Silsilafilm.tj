import { getStats } from '../api/admin.js'
import { Loaded } from '../components/States.jsx'
import { formatPrice } from '../lib/format.js'
import { useLoad } from '../lib/useLoad.js'

export default function AdminOverview() {
  const stats = useLoad(getStats, [])
  return (
    <Loaded state={stats}>
      {(data) => (
        <dl className="stats">
          <div><dt>Пользователи</dt><dd>{data.users}</dd></div>
          <div><dt>Активные подписки</dt><dd>{data.activeSubscriptions}</dd></div>
          <div><dt>Продано билетов</dt><dd>{data.ticketsSold}</dd></div>
          <div><dt>Будущие сеансы</dt><dd>{data.upcomingShowtimes}</dd></div>
          <div><dt>Фильмы в каталоге</dt><dd>{data.movies}</dd></div>
          <div><dt>Из них онлайн</dt><dd>{data.onlineMovies}</dd></div>
          <div><dt>Билеты, сумма</dt><dd>{formatPrice(data.ticketRevenue)}</dd></div>
          <div><dt>Подписки, сумма</dt><dd>{formatPrice(data.subscriptionRevenue)}</dd></div>
        </dl>
      )}
    </Loaded>
  )
}
