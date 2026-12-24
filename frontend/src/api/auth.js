import { getData } from './client.js'

export const login = (body) => getData('/api/auth/login', { method: 'POST', body })
export const register = (body) => getData('/api/auth/register', { method: 'POST', body })
export const getMe = (signal) => getData('/api/users/me', { signal })
