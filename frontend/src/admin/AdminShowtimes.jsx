import { deleteShowtime, getShowtimes } from '../api/admin.js'
import ActionNote from '../components/ActionNote.jsx'
import { Empty, Loaded } from '../components/States.jsx'
import { formatDateTime, formatPrice } from '../lib/format.js'
import { useAction } from '../lib/useAction.js'
import { useLoad } from '../lib/useLoad.js'

export default function AdminShowtimes() {
  const showtimes = useLoad(getShowtimes, [])
  const action = useAction()

  async function remove(showtime) {
    if (!window.confirm(`Удалить сеанс «${showtime.movieTitle}», ${formatDateTime(showtime.startsAt)}?`)) return
    if (await action.run(() => deleteShowtime(showtime.id), 'Сеанс удалён.')) showtimes.reload()
  }

  return (
    <>
      <p className="hint">Новый сеанс добавляется на вкладке «Фильмы»: кнопка «Добавить сеанс» рядом с фильмом.</p>
      <ActionNote action={action} />
      <Loaded state={showtimes} empty={<Empty>Будущих сеансов нет.</Empty>}>
        {(items) => (
          <div className="admin-table">
            <table>
              <thead><tr><th>Фильм</th><th>Начало</th><th>Зал</th><th>Цена</th><th>Продано</th><th>Действия</th></tr></thead>
              <tbody>
                {items.map((showtime) => (
                  <tr key={showtime.id}>
                    <td>{showtime.movieTitle}</td>
                    <td>{formatDateTime(showtime.startsAt)}</td>
                    <td>{showtime.hallName}</td>
                    <td>{formatPrice(showtime.price)}</td>
                    <td>{showtime.soldSeats} из {showtime.totalSeats}</td>
                    <td className="admin-table__actions">
                      <button className="link link--danger" disabled={action.isBusy || showtime.soldSeats > 0}
                        title={showtime.soldSeats > 0 ? 'На сеанс уже проданы билеты' : undefined} onClick={() => remove(showtime)}>Удалить</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Loaded>
    </>
  )
}
