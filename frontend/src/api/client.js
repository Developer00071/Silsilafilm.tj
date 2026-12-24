import { API_URL, USE_MOCKS } from './config.js'

const SESSION_KEY = 'silsila.session'

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export const session = {
  read() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY))
    } catch {
      return null
    }
  },
  write: (value) => localStorage.setItem(SESSION_KEY, JSON.stringify(value)),
  clear: () => localStorage.removeItem(SESSION_KEY),
}

let onUnauthorized = () => {}
/** AuthContext сообщает, что делать, когда токен истёк. */
export const setUnauthorizedHandler = (handler) => { onUnauthorized = handler }

// Часть сервисов отвечает на английском или таджикском, сайт - на русском.
const MESSAGES = {
  401: 'Войдите в аккаунт, чтобы продолжить.',
  403: 'Для этого действия нужны права администратора.',
  404: 'Такой страницы или записи нет.',
  409: 'Это место только что заняли. Выберите другое.',
  429: 'Лимит запросов к ИИ на сегодня исчерпан. Попробуйте позже.',
  502: 'Сервис ИИ не ответил. Попробуйте ещё раз через минуту.',
}
const isRussian = (text) => /[а-яё]/i.test(text ?? '') && !/[ӣӯҳҷқғ]/i.test(text)

/**
 * Единственное место с fetch. Возвращает весь ответ { statusCode, message, data, ... }.
 * body: объект уйдёт как JSON, FormData - как есть.
 */
export async function request(path, { method = 'GET', body, signal } = {}) {
  const token = session.read()?.token
  const send = USE_MOCKS ? (await import('../mocks/server.js')).mockFetch : fetch
  const isForm = body instanceof FormData

  let response
  try {
    response = await send(API_URL + path, {
      method,
      signal,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body && !isForm && { 'Content-Type': 'application/json' }),
      },
      body: isForm ? body : body && JSON.stringify(body),
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError(0, 'Сервер не отвечает. Проверьте, что backend запущен, и повторите.')
  }

  const result = await response.json().catch(() => null)
  if (response.ok) return result

  const isAuthRequest = path.startsWith('/api/auth/')
  if (response.status === 401 && !isAuthRequest) onUnauthorized()

  const message = isRussian(result?.message)
    ? result.message
    : MESSAGES[response.status] ?? 'Запрос не выполнен. Попробуйте ещё раз.'
  throw new ApiError(response.status, message)
}

export const getData = async (path, options) => (await request(path, options)).data
