import { Link } from 'react-router-dom'
import { getFavorites } from '../api/library.js'
import { MovieGrid } from '../components/MovieCard.jsx'
import { Empty, Loaded } from '../components/States.jsx'
import { useLoad } from '../lib/useLoad.js'
import { useTitle } from '../lib/useTitle.js'

export default function FavoritesPage() {
  useTitle('Избранное')
  const favorites = useLoad(getFavorites, [])
  return (
    <section className="section section--page">
      <h1>Избранное</h1>
      <Loaded state={favorites} empty={
        <Empty action={<Link className="button" to="/movies">Выбрать фильм</Link>}>
          Здесь появятся фильмы, которые вы добавите в избранное.
        </Empty>
      }>
        {(movies) => <MovieGrid movies={movies} />}
      </Loaded>
    </section>
  )
}
