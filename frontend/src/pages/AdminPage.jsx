import { useSearchParams } from 'react-router-dom'
import AdminMovies from '../admin/AdminMovies.jsx'
import AdminOverview from '../admin/AdminOverview.jsx'
import AdminShowtimes from '../admin/AdminShowtimes.jsx'
import AdminUsers from '../admin/AdminUsers.jsx'
import { useTitle } from '../lib/useTitle.js'

const TABS = {
  overview: ['Обзор', AdminOverview],
  movies: ['Фильмы', AdminMovies],
  showtimes: ['Сеансы', AdminShowtimes],
  users: ['Пользователи', AdminUsers],
}

export default function AdminPage() {
  useTitle('Админка')
  const [params, setParams] = useSearchParams()
  const tab = TABS[params.get('tab')] ? params.get('tab') : 'overview'
  const [, Content] = TABS[tab]

  return (
    <section className="section section--page">
      <h1>Админка</h1>
      <div className="chips" role="group" aria-label="Раздел">
        {Object.entries(TABS).map(([value, [label]]) => (
          <button key={value} aria-pressed={value === tab} onClick={() => setParams({ tab: value })}>{label}</button>
        ))}
      </div>
      <Content />
    </section>
  )
}
