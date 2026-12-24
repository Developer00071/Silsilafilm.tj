const format = (options) => (value) => new Date(value).toLocaleString('ru-RU', options)

export const formatDate = format({ day: 'numeric', month: 'long', year: 'numeric' })
export const formatTime = format({ hour: '2-digit', minute: '2-digit' })
export const formatDay = format({ weekday: 'long', day: 'numeric', month: 'long' })
export const formatDateTime = format({ day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
export const formatPrice = (value) => `${Number(value).toLocaleString('ru-RU')} сомони`

export function formatDuration(minutes) {
  if (minutes < 60) return `${minutes} мин`
  const rest = minutes % 60
  return `${Math.floor(minutes / 60)} ч${rest ? ` ${rest} мин` : ''}`
}

/** 75 -> «1:15» */
export const formatClock = (seconds) =>
  `${Math.floor((seconds || 0) / 60)}:${String(Math.floor((seconds || 0) % 60)).padStart(2, '0')}`

/** plural(3, 'билет', 'билета', 'билетов') -> «3 билета» */
export function plural(count, one, few, many) {
  const form = { one, few }[new Intl.PluralRules('ru').select(count)] ?? many
  return `${count} ${form}`
}

export const groupBy = (items, getKey) => {
  const groups = new Map()
  for (const item of items) {
    const key = getKey(item)
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return [...groups]
}
