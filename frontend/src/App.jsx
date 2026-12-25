import { useEffect } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import Header from './components/Header.jsx'
import Footer from './components/Footer.jsx'
import { useAuth } from './context/AuthContext.jsx'
import AdminPage from './pages/AdminPage.jsx'
import HomePage from './pages/HomePage.jsx'
import MoviesPage from './pages/MoviesPage.jsx'
import MoviePage from './pages/MoviePage.jsx'
import AuthPage from './pages/AuthPage.jsx'
import AiPage from './pages/AiPage.jsx'
import ChainPage from './pages/ChainPage.jsx'
import OnlinePage from './pages/OnlinePage.jsx'
import StarPage from './pages/StarPage.jsx'
import SubscriptionPage from './pages/SubscriptionPage.jsx'
import ShowtimePage from './pages/ShowtimePage.jsx'
import TicketsPage from './pages/TicketsPage.jsx'
import WatchPage from './pages/WatchPage.jsx'
import FavoritesPage from './pages/FavoritesPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'

function Private() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  return user ? <Outlet /> : <Navigate to="/login" replace state={{ from: pathname }} />
}

/** Права всё равно проверяет сервер. Здесь только не показываем пустую страницу. */
function AdminOnly() {
  const { user } = useAuth()
  return user.role === 'Admin' ? <Outlet /> : <NotFoundPage />
}

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  return (
    <>
      <a className="skip" href="#content">К содержанию</a>
      <Header />
      <main id="content" key={pathname}>
        <ErrorBoundary>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/movies" element={<MoviesPage />} />
          <Route path="/movies/:id" element={<MoviePage />} />
          <Route path="/watch/:id" element={<WatchPage />} />
          <Route path="/chain" element={<ChainPage />} />
          <Route path="/online" element={<OnlinePage />} />
          <Route path="/star" element={<StarPage />} />
          <Route path="/subscription" element={<SubscriptionPage />} />
          <Route path="/showtimes/:id" element={<ShowtimePage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route element={<Private />}>
            <Route path="/ai" element={<AiPage />} />
            <Route path="/tickets" element={<TicketsPage />} />
            <Route path="/favorites" element={<FavoritesPage />} />
            <Route element={<AdminOnly />}><Route path="/admin" element={<AdminPage />} /></Route>
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </ErrorBoundary>
      </main>
      <Footer />
    </>
  )
}
