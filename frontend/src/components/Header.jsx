import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

const LINKS = [
  ['/movies', 'Фильмы'],
  ['/online', 'Онлайн'],
  ['/chain', 'Цепь фильмов'],
  ['/star', 'Вы на афише'],
  ['/ai', 'Поиск по фото'],
  ['/tickets', 'Мои билеты'],
  ['/favorites', 'Избранное'],
  ['/subscription', 'Подписка'],
]

export default function Header() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const [isOpen, setIsOpen] = useState(false)
  const close = () => setIsOpen(false)

  return (
    <header className={`header ${pathname === '/' ? 'header--over' : ''}`}>
      <Link to="/" className="logo" onClick={close}>Silsila<span>Film</span></Link>
      <button className="menu-button" aria-expanded={isOpen} aria-controls="menu" onClick={() => setIsOpen(!isOpen)}>
        {isOpen ? 'Закрыть' : 'Меню'}
      </button>
      <nav id="menu" className={isOpen ? 'menu menu--open' : 'menu'} aria-label="Главное меню">
        {LINKS.map(([to, label]) => <NavLink key={to} to={to} onClick={close}>{label}</NavLink>)}
        {user ? (
          <>
            {user.role === 'Admin' && <NavLink to="/admin" onClick={close}>Админка</NavLink>}
            <span className="menu__user">{user.fullName}</span>
            <button className="link" onClick={() => { close(); logout() }}>Выйти</button>
          </>
        ) : (
          <NavLink to="/login" onClick={close}>Войти</NavLink>
        )}
      </nav>
    </header>
  )
}
