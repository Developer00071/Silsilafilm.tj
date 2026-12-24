import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useTitle } from '../lib/useTitle.js'

const TEXT = {
  login: { title: 'Вход', button: 'Войти', busy: 'Входим', other: 'Создать аккаунт', path: '/register' },
  register: { title: 'Регистрация', button: 'Создать аккаунт', busy: 'Создаём аккаунт', other: 'У меня уже есть аккаунт', path: '/login' },
}

export default function AuthPage({ mode }) {
  const text = TEXT[mode]
  useTitle(text.title)
  const { user, [mode]: submit } = useAuth()
  const { state } = useLocation()
  const [error, setError] = useState(null)
  const [isBusy, setIsBusy] = useState(false)

  if (user) return <Navigate to={state?.from ?? '/'} replace state={state} />

  async function onSubmit(event) {
    event.preventDefault()
    setIsBusy(true)
    setError(null)
    try {
      await submit(Object.fromEntries(new FormData(event.currentTarget)))
    } catch (failure) {
      setError(failure.message)
      setIsBusy(false)
    }
  }

  return (
    <section className="auth">
      <form onSubmit={onSubmit}>
        <h1>{text.title}</h1>
        {mode === 'register' && (
          <label>Имя<input name="fullName" autoComplete="name" required minLength="2" maxLength="100" /></label>
        )}
        <label>Email<input name="email" type="email" autoComplete="email" required maxLength="256" /></label>
        <label>
          Пароль
          <input name="password" type="password" required maxLength="100" minLength={mode === 'register' ? 8 : undefined}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          {mode === 'register' && <span className="hint">Не короче 8 символов</span>}
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button" disabled={isBusy}>{isBusy ? text.busy : text.button}</button>
        <Link to={text.path} state={state}>{text.other}</Link>
      </form>
    </section>
  )
}
