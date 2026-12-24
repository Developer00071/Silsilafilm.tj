import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import * as api from '../api/auth.js'
import { session, setUnauthorizedHandler } from '../api/client.js'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => session.read()?.user ?? null)

  useEffect(() => {
    // Токен истёк: выходим, а закрытые страницы сами отправят на вход.
    setUnauthorizedHandler(() => {
      session.clear()
      setUser(null)
    })
    if (session.read()) api.getMe().then(setUser).catch(() => {})
  }, [])

  const value = useMemo(() => {
    const enter = (send) => async (form) => {
      const result = await send(form)
      session.write(result)
      setUser(result.user)
    }
    return {
      user,
      login: enter(api.login),
      register: enter(api.register),
      logout() {
        session.clear()
        setUser(null)
      },
    }
  }, [user])

  return <AuthContext value={value}>{children}</AuthContext>
}
