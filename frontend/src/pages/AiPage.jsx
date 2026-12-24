import { useState } from 'react'
import { recommend } from '../api/ai.js'
import MediaSearch from '../components/MediaSearch.jsx'
import MovieCard from '../components/MovieCard.jsx'
import { Empty, Loader } from '../components/States.jsx'
import { useTitle } from '../lib/useTitle.js'

const IDEAS = ['лёгкая комедия на вечер', 'умная фантастика про космос', 'история о дружбе, чтобы поплакать']

export default function AiPage() {
  useTitle('Поиск с ИИ')
  const [text, setText] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState(null)
  const [results, setResults] = useState(null)

  async function onSubmit(event) {
    event.preventDefault()
    setIsBusy(true)
    setError(null)
    setResults(null)
    try {
      setResults(await recommend(text.trim()))
    } catch (failure) {
      setError(failure.message)
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <>
      <section className="section section--page section--split">
        <div>
          <h1>Найди фильм по фото</h1>
          <p className="lead">Загрузите кадр или короткое видео. ИИ предложит до трёх вариантов и покажет, насколько уверен в каждом.</p>
        </div>
        <MediaSearch />
      </section>

      <section className="section">
        <h2>Или опишите словами</h2>
        <form className="wish" onSubmit={onSubmit}>
          <textarea value={text} onChange={(event) => setText(event.target.value)} rows="3" maxLength="500" required
            aria-label="Какой фильм хочется посмотреть" placeholder="Например: лёгкая комедия на вечер" />
          <div className="chips">
            {IDEAS.map((idea) => <button key={idea} type="button" onClick={() => setText(idea)}>{idea}</button>)}
          </div>
          <button className="button" disabled={isBusy || !text.trim()}>{isBusy ? 'Подбираем' : 'Подобрать фильм'}</button>
        </form>
        <div aria-live="polite">
          {isBusy && <Loader label="ИИ читает каталог. Обычно это несколько секунд." />}
          {error && <p className="form-error">{error}</p>}
          {results?.length === 0 && <Empty>Подходящих фильмов в каталоге нет. Опишите по-другому.</Empty>}
          {results?.length > 0 && (
            <div className="grid grid--wide">
              {results.map(({ movie, reason }) => <MovieCard key={movie.id} movie={movie}><p>{reason}</p></MovieCard>)}
            </div>
          )}
        </div>
      </section>
    </>
  )
}
