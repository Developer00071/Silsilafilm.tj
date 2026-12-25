import { updateMovie } from '../api/admin.js'
import { getMovie } from '../api/movies.js'
import ActionNote from '../components/ActionNote.jsx'
import { Loaded } from '../components/States.jsx'
import { useAction } from '../lib/useAction.js'
import { useLoad } from '../lib/useLoad.js'

export default function MovieForm({ id, onSaved }) {
  const movie = useLoad((signal) => getMovie(id, signal), [id])
  const save = useAction()

  async function onSubmit(event) {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget))
    if (await save.run(() => updateMovie(id, form))) onSaved()
  }

  return (
    <Loaded state={movie}>
      {(data) => (
        <form className="admin-form" onSubmit={onSubmit}>
          <label>Название<input name="title" defaultValue={data.title} required maxLength="500" /></label>
          <label>Описание<textarea name="description" defaultValue={data.description} rows="5" maxLength="5000" /></label>
          <label>Трейлер<input name="trailerUrl" defaultValue={data.trailerUrl ?? ''} placeholder="Ссылка на YouTube" /></label>
          <label>
            Видео для просмотра онлайн
            <input name="videoUrl" defaultValue={data.videoUrl ?? ''} placeholder="/videos/film.mp4" />
            <span className="hint">Файл должен лежать на сервере в wwwroot/videos. Пусто: фильм только в кино.</span>
          </label>
          <ActionNote action={save} />
          <button className="button" disabled={save.isBusy}>{save.isBusy ? 'Сохраняем' : 'Сохранить'}</button>
        </form>
      )}
    </Loaded>
  )
}
