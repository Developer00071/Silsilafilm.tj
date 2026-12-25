import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { getNewMovies } from '../api/movies.js'
import { getShowtimes } from '../api/tickets.js'
import HeroStage from '../components/HeroStage.jsx'
import MediaSearch from '../components/MediaSearch.jsx'
import { MovieGrid } from '../components/MovieCard.jsx'
import OpenFilms from '../components/OpenFilms.jsx'
import { OPEN_ANIME, OPEN_HORROR } from '../lib/openFilms.js'
import Showtimes from '../components/Showtimes.jsx'
import { Empty, Loaded } from '../components/States.jsx'
import { formatDay } from '../lib/format.js'
import { useLoad } from '../lib/useLoad.js'
import { useTitle } from '../lib/useTitle.js'

export default function HomePage() {
  useTitle('')
  const movies = useLoad(getNewMovies, [])
  const showtimes = useLoad((signal) => getShowtimes({}, signal), [])
  const [isOpen, setIsOpen] = useState(false)
  const open = useCallback(() => setIsOpen(true), [])
  const hasStage = movies.data?.length > 0

  const nearest = showtimes.data?.filter((item) => formatDay(item.startsAt) === formatDay(showtimes.data[0].startsAt))

  return (
    <>
      <section className={`hero ${isOpen || movies.error || movies.data?.length === 0 ? 'hero--open' : ''}`}>
        {hasStage && <HeroStage movies={movies.data} onOpen={open} />}
        <div className="hero__text">
          <h1><span className="hidden">SilsilaFilm. </span>Силсила значит цепь. Один фильм ведёт к другому.</h1>
          <div className="actions">
            <Link className="button" to="/movies">Выбрать фильм</Link>
            <Link className="button button--quiet" to="/online">Смотреть онлайн</Link>
          </div>
        </div>
      </section>

      <section className="section">
        <header className="section__head"><h2>Новинки</h2><Link to="/movies">Весь каталог</Link></header>
        <Loaded state={movies} empty={<Empty>В каталоге пока нет фильмов.</Empty>}>
          {(data) => <MovieGrid movies={data} />}
        </Loaded>
      </section>

      <section className="section">
        <header className="section__head"><h2>Аниме онлайн</h2><Link to="/chain">Цепь фильмов в 3D</Link></header>
        <OpenFilms films={OPEN_ANIME} />
      </section>

      <section className="section">
        <header className="section__head"><h2>Ужасы онлайн</h2></header>
        <OpenFilms films={OPEN_HORROR} />
      </section>

      <section className="section">
        <header className="section__head"><h2>Одна подписка на всё онлайн</h2><Link to="/subscription">Выбрать тариф</Link></header>
        <p className="lead">Смотрите онлайн-фильмы целиком, скачивайте их и продолжайте с того же места.</p>
      </section>

      <section className="dive">
        <img src="/demo/poster.jpg" alt="" width="1280" height="720" loading="lazy" />
        <div>
          <h2>Окажитесь внутри фильма</h2>
          <p className="lead">Вы сидите в 3D-зале. В потоп вода выходит из экрана и заливает ряды, в бою летят искры и дрожит кресло.</p>
          <Link className="button" to="/watch/demo">Попробовать за минуту</Link>
        </div>
      </section>

      <section className="section">
        <header className="section__head"><h2>Станьте звездой афиши</h2><Link to="/star">Сделать афишу</Link></header>
        <p className="lead">Сфотографируйтесь, и сайт нарисует афишу с вами в главной роли. Её можно скачать.</p>
      </section>

      <section className="section section--split" id="photo">
        <div>
          <h2>Найди фильм по фото</h2>
          <p className="lead">Остался кадр, а название забылось? Загрузите снимок экрана или короткое видео, и ИИ предложит до трёх вариантов.</p>
          <p><Link to="/ai">Описать фильм словами</Link></p>
        </div>
        <MediaSearch />
      </section>

      <section className="section">
        <h2>Ближайшие сеансы</h2>
        <Loaded state={showtimes} empty={<Empty>Новых сеансов пока нет.</Empty>}>
          {() => <Showtimes items={nearest} withTitle />}
        </Loaded>
      </section>
    </>
  )
}
