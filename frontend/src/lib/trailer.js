const YOUTUBE_EMBED = 'https://www.youtube.com/embed/'

/** Адрес плеера для экрана 3D-зала: трейлер начинается сам и без кнопок. Другие сайты не встраиваем. */
export const youtubePlayerUrl = (trailerUrl) =>
  trailerUrl?.startsWith(YOUTUBE_EMBED) ? `${trailerUrl}?autoplay=1&controls=0&rel=0&playsinline=1` : null
