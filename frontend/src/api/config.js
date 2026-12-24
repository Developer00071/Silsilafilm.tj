const env = import.meta.env

export const API_URL = (env.VITE_API_URL ?? 'http://localhost:5090').replace(/\/$/, '')
export const USE_MOCKS = env.VITE_USE_MOCKS === 'true'

const isReady = (flag) => USE_MOCKS || flag === 'true'
export const HAS_NEW_MOVIES = isReady(env.VITE_HAS_NEW_MOVIES)
export const HAS_LIBRARY = isReady(env.VITE_HAS_LIBRARY)
export const HAS_DOWNLOAD = env.VITE_HAS_DOWNLOAD === 'true'

const isLocalFile = (path) => path.startsWith('/demo/')

/**
 * Эффектам погружения нужен доступ к пикселям и звуку видео. Браузер даёт его, только если видео
 * с того же сайта или сервер разрешил CORS. При разработке Vite сам проксирует /videos.
 */
export const canReadVideo = (path) =>
  isLocalFile(path) || (env.DEV && path.startsWith('/')) || env.VITE_VIDEO_CORS === 'true'

export const videoSrc = (path) => (isLocalFile(path) || (env.DEV && path.startsWith('/')) ? path : fileUrl(path))

/** Видео лежит на сервере API; внешний адрес оставляем как есть. */
export const fileUrl = (path) => (/^https?:/.test(path) ? path : API_URL + path)
