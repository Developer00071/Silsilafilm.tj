// Бесплатная библиотека: полные фильмы с Wikimedia Commons (общественное достояние и свободные лицензии).
// Список собран заранее и лежит в src/data/library.json, поэтому поиск не зависит ни от backend, ни от чужих сайтов.

const encode = (text) => encodeURIComponent(text).replace(/[()'!*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
const MEDIA = 'https://upload.wikimedia.org/wikipedia/commons'
const API = 'https://commons.wikimedia.org/w/api.php'
const SUBTITLES = { ru: 'Русские', en: 'Английские' }

function toFilm({ file, folder, low, hd, subs, ...film }) {
  const name = encode(file.replaceAll(' ', '_'))
  const video = (kind) => (kind === 'original' ? `${MEDIA}/${folder}/${name}` : `${MEDIA}/transcoded/${folder}/${name}/${name}.${kind}`)
  return {
    ...film,
    isOpen: true, isOnline: true, isFree: true,
    videoUrl: video(low),
    hdUrl: hd ? video(hd) : null,
    subtitles: subs && {
      label: SUBTITLES[subs],
      url: `${API}?${new URLSearchParams({ action: 'timedtext', title: `File:${file}`, lang: subs, trackformat: 'vtt', origin: '*' })}`,
    },
    // Кадр из середины: в начале обычно титры или чёрный экран.
    frameUrl: `${MEDIA}/thumb/${folder}/${name}/500px-seek%3D${Math.round(film.seconds * 0.4)}-${name}.jpg`,
  }
}

let loading
/** Список грузим, только когда он понадобился. */
export const getLibrary = () => (loading ??= import('../data/library.json').then(({ default: films }) => films.map(toFilm)))

export const isLibraryId = (id) => /^Q\d+$/.test(id)
export const getLibraryFilm = async (id) => (await getLibrary()).find((film) => film.id === id)

const clean = (text) => text.toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Сколько букв надо поменять, чтобы из одного слова получилось другое. */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]))
    row = next
  }
  return row[b.length]
}

function wordScore(word, words) {
  let best = 0
  for (const other of words) {
    if (other === word) return 4
    if (other.startsWith(word)) best = Math.max(best, 3)
    else if (word.length > 2 && other.includes(word)) best = Math.max(best, 2)
    // Опечатка: одна на короткое слово, две на длинное.
    else if (word.length > 3 && distance(word, other.slice(0, word.length + 1)) <= (word.length > 6 ? 2 : 1)) best = Math.max(best, 1)
  }
  return best
}

const index = new WeakMap()
function wordsOf(film) {
  if (!index.has(film)) {
    index.set(film, {
      title: clean(`${film.title} ${film.originalTitle ?? ''}`).split(' '),
      rest: clean(`${film.director ?? ''} ${film.genres.join(' ')} ${film.releaseYear ?? ''}`).split(' '),
    })
  }
  return index.get(film)
}

/** Ищет по названию, режиссёру, жанру и году, прощает опечатки. Каждое слово запроса должно найтись. */
export function searchLibrary(films, query) {
  const wanted = clean(query).split(' ').filter(Boolean)
  if (!wanted.length) return films
  return films
    .map((film, order) => {
      const { title, rest } = wordsOf(film)
      let score = 0
      for (const word of wanted) {
        const found = Math.max(wordScore(word, title) * 2, wordScore(word, rest))
        if (!found) return null
        score += found
      }
      return { film, order, score }
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ film }) => film)
}
