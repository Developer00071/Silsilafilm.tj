const env = import.meta.env

export const API_URL = (env.VITE_API_URL ?? 'http://localhost:5090').replace(/\/$/, '')
export const USE_MOCKS = env.VITE_USE_MOCKS === 'true'

const isReady = (flag) => USE_MOCKS || flag === 'true'
export const HAS_NEW_MOVIES = isReady(env.VITE_HAS_NEW_MOVIES)
export const HAS_LIBRARY = isReady(env.VITE_HAS_LIBRARY)
export const HAS_DOWNLOAD = env.VITE_HAS_DOWNLOAD === 'true'

const isLocalFile = (path) => path.startsWith('/demo/')
// Wikimedia разрешает читать кадры и звук своих видео, но Safari всё равно запрещает.
const isSafari = navigator.vendor.startsWith('Apple')
const isOpenHost = (path) => path.startsWith('https://upload.wikimedia.org/') && !isSafari

/**
 * Эффектам погружения нужен доступ к пикселям и звуку видео. Браузер даёт его, только если видео
 * с того же сайта или сервер разрешил CORS. При разработке Vite сам проксирует /videos.
 */
export const canReadVideo = (path) =>
  isLocalFile(path) || isOpenHost(path) || (env.DEV && path.startsWith('/')) || env.VITE_VIDEO_CORS === 'true'

export const videoSrc = (path) => (isLocalFile(path) || (env.DEV && path.startsWith('/')) ? path : fileUrl(path))

/** Трейлер и фильм идут в одном <video>, поэтому решаем сразу для обоих. */
export const canReadSession = ({ videoUrl, trailer }) => canReadVideo(videoUrl) && (!trailer || canReadVideo(trailer.url))

/** Видео лежит на сервере API; внешний адрес оставляем как есть. */
export const fileUrl = (path) => (/^https?:/.test(path) ? path : API_URL + path)
