import { useState } from 'react'
import { deleteMovie, importMovies } from '../api/admin.js'
import { getMovies } from '../api/movies.js'
import ActionNote from '../components/ActionNote.jsx'
import FindAnywhere from '../components/FindAnywhere.jsx'
import Modal from '../components/Modal.jsx'
import Pages from '../components/Pages.jsx'
import { Empty, Loaded } from '../components/States.jsx'
import { useAction } from '../lib/useAction.js'
import { useLoad } from '../lib/useLoad.js'
import { useSearch } from '../lib/useSearch.js'
import MovieForm from './MovieForm.jsx'
import ShowtimeForm from './ShowtimeForm.jsx'

const IMPORT_COUNT = 10
const MIN_FIND_LENGTH = 2

export default function AdminMovies() {
  const { text, setText, search, page, setPage } = useSearch()
  const movies = useLoad((signal) => getMovies({ search, pageNumber: page }, signal), [search, page])
  const action = useAction()
  // Открытое окно: { kind: 'edit' | 'showtime', movie }
  const [modal, setModal] = useState(null)

  async function remove(movie) {
    if (!window.confirm(`Удалить фильм «${movie.title}» и его сеансы? Вернуть его будет нельзя.`)) return
    if (await action.run(() => deleteMovie(movie.id), `Фильм «${movie.title}» удалён.`)) movies.reload()
  }
  async function load() {
    const isDone = await action.run(() => importMovies(IMPORT_COUNT),
      ({ added, updated }) => `Из Кинопоиска: добавлено ${added}, обновлено ${updated}.`)
    if (isDone) movies.reload()
  }
  function onSaved(message) {
    setModal(null)
    action.run(async () => {}, message)
    movies.reload()
  }

  return (
    <>
      <div className="admin-tools">
        <input type="search" value={text} onChange={(event) => setText(event.target.value)} placeholder="Название фильма" aria-label="Поиск фильма" />
        <button className="button button--quiet" disabled={action.isBusy} onClick={load}>
          {action.isBusy ? 'Подождите' : `Загрузить ${IMPORT_COUNT} новых фильмов`}
        </button>
      </div>
      <ActionNote action={action} />
      <Loaded state={movies}>
        {({ data, totalPages }) => data.length === 0 ? <Empty>В каталоге такого фильма нет.</Empty> : (
          <>
            <div className="admin-table">
              <table>
                <thead><tr><th>Фильм</th><th>Год</th><th>Просмотр</th><th>Действия</th></tr></thead>
                <tbody>
                  {data.map((movie) => (
                    <tr key={movie.id}>
                      <td>{movie.title}</td>
                      <td>{movie.releaseYear}</td>
                      <td>{movie.isOnline ? 'Онлайн' : 'Только кино'}</td>
                      <td className="admin-table__actions">
                        <button className="link" onClick={() => setModal({ kind: 'showtime', movie })}>Добавить сеанс</button>
                        <button className="link" onClick={() => setModal({ kind: 'edit', movie })}>Изменить</button>
                        <button className="link link--danger" disabled={action.isBusy} onClick={() => remove(movie)}>Удалить</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pages page={page} total={totalPages} onChange={setPage} />
          </>
        )}
      </Loaded>
      {search.length >= MIN_FIND_LENGTH && <FindAnywhere key={search} title={search} onFound={movies.reload} />}

      {modal && (
        <Modal title={modal.movie.title} onClose={() => setModal(null)}>
          {modal.kind === 'edit'
            ? <MovieForm id={modal.movie.id} onSaved={() => onSaved('Фильм сохранён.')} />
            : <ShowtimeForm movie={modal.movie} onSaved={() => onSaved(`Сеанс фильма «${modal.movie.title}» добавлен.`)} />}
        </Modal>
      )}
    </>
  )
}
