import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { checkMedia, searchByMedia } from '../api/ai.js'
import { useAuth } from '../context/AuthContext.jsx'
import { Loader } from './States.jsx'
import MovieCard from './MovieCard.jsx'

export default function MediaSearch() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [isOver, setIsOver] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState(null)
  const [results, setResults] = useState(null)

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  function choose(next) {
    if (!next || isBusy) return
    const problem = checkMedia(next)
    setError(problem)
    setResults(null)
    setFile(problem ? null : next)
  }

  async function search() {
    if (!user) return navigate('/login', { state: { from: '/ai' } })
    setIsBusy(true)
    setError(null)
    try {
      setResults(await searchByMedia(file))
    } catch (failure) {
      setError(failure.message)
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className="media">
      <label
        className={`drop ${isOver ? 'drop--over' : ''}`}
        onDragOver={(event) => { event.preventDefault(); setIsOver(true) }}
        onDragLeave={() => setIsOver(false)}
        onDrop={(event) => { event.preventDefault(); setIsOver(false); choose(event.dataTransfer.files[0]) }}
      >
        <input type="file" accept=".jpg,.jpeg,.png,.webp,.mp4" disabled={isBusy}
          onChange={(event) => { choose(event.target.files[0]); event.target.value = '' }} />
        {file && preview
          ? (file.type.startsWith('video')
            ? <video src={preview} muted loop autoPlay playsInline />
            : <img src={preview} alt="Выбранный кадр" />)
          : <span className="drop__text"><b>Выберите кадр</b> или перетащите его сюда</span>}
      </label>
      <p className="hint">Фото JPG, PNG, WEBP до 5 МБ или видео MP4 до 10 МБ</p>
      {file && !results && (
        <button className="button" onClick={search} disabled={isBusy}>{isBusy ? 'Ищем фильм' : 'Найти фильм'}</button>
      )}
      <div aria-live="polite">
        {isBusy && <Loader label="ИИ рассматривает кадр. Обычно это несколько секунд." />}
        {error && <p className="form-error">{error}</p>}
        {results?.length === 0 && <p>Фильм не узнали. Попробуйте кадр, где видно лица или место действия.</p>}
        {results?.length > 0 && (
          <ul className="matches">
            {results.map((match) => (
              <li key={`${match.title}-${match.year}`}>
                <div className="matches__score">
                  <meter min="0" max="1" value={match.confidence} aria-label="Уверенность" />
                  <span>{Math.round(match.confidence * 100)}%</span>
                </div>
                {match.movie
                  ? <MovieCard movie={match.movie} />
                  : <p><b>{match.title}</b>{match.year && `, ${match.year}`}<br />Этого фильма нет в каталоге. <Link to="/movies">Посмотреть каталог</Link></p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
