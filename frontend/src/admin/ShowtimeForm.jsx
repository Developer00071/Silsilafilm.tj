import { createShowtime, getHalls } from '../api/admin.js'
import ActionNote from '../components/ActionNote.jsx'
import { Empty, Loaded } from '../components/States.jsx'
import { useAction } from '../lib/useAction.js'
import { useLoad } from '../lib/useLoad.js'

export default function ShowtimeForm({ movie, onSaved }) {
  const halls = useLoad(getHalls, [])
  const save = useAction()

  async function onSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const showtime = {
      movieId: movie.id,
      hallId: Number(form.get('hallId')),
      price: Number(form.get('price')),
      // Браузер отдаёт местное время, сервер хранит UTC.
      startsAt: new Date(form.get('startsAt')).toISOString(),
    }
    if (new Date(showtime.startsAt) <= new Date())
      return save.run(() => Promise.reject(new Error('Выберите время в будущем.')))
    if (await save.run(() => createShowtime(showtime))) onSaved()
  }

  return (
    <Loaded state={halls} empty={<Empty>Нет ни одного зала.</Empty>}>
      {(items) => (
        <form className="admin-form" onSubmit={onSubmit}>
          <label>Зал<select name="hallId">{items.map((hall) => <option key={hall.id} value={hall.id}>{hall.name}</option>)}</select></label>
          <label>Начало<input name="startsAt" type="datetime-local" required /></label>
          <label>Цена билета, сомони<input name="price" type="number" min="1" max="10000" defaultValue="40" required /></label>
          <ActionNote action={save} />
          <button className="button" disabled={save.isBusy}>{save.isBusy ? 'Добавляем' : 'Добавить сеанс'}</button>
        </form>
      )}
    </Loaded>
  )
}
