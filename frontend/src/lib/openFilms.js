// Фильмы со свободной лицензией. Видео и субтитры отдаёт Wikimedia Commons и разрешает их показ (CORS).
// Нужны в двух случаях: разделы «Аниме онлайн» и «Ужасы онлайн» и запасная копия, если на нашем сервере нет файла.
const MEDIA = 'https://upload.wikimedia.org/wikipedia/commons'
const API = 'https://commons.wikimedia.org/w/api.php'

const encode = (text) => encodeURIComponent(text).replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29'))

function commons(folder, name, { hd = true, subtitles, frame } = {}) {
  const file = encode(name.replaceAll(' ', '_'))
  const video = (quality) => `${MEDIA}/transcoded/${folder}/${file}/${file}.${quality}.vp9.webm`
  return {
    videoUrl: video('480p'),
    hdUrl: hd ? video('1080p') : null,
    subtitles: subtitles && {
      label: subtitles === 'ru' ? 'Русские' : 'Английские',
      url: `${API}?${new URLSearchParams({ action: 'timedtext', title: `File:${name}`, lang: subtitles, trackformat: 'vtt', origin: '*' })}`,
    },
    frameUrl: `${MEDIA}/thumb/${folder}/${file}/960px-${frame ? `seek%3D${frame}` : ''}-${file}.jpg`,
  }
}

const TRAILERS = {
  sintel: { title: 'Синтел', url: commons('0/06', 'Sintel trailer-1080p.ogv').videoUrl },
  zombies: { title: 'Ночь живых мертвецов', url: commons('e/ee', 'Night Of The Living Dead (1968) - trailer.webm').videoUrl },
  bunny: { title: 'Большой Бак Банни', url: commons('1/18', 'Big Buck Bunny Trailer 1080p.ogv').videoUrl },
}

const film = (genre, ownTrailer) => (id, title, originalTitle, releaseYear, durationMinutes, genres, credit, description, media) => ({
  id, title, originalTitle, releaseYear, durationMinutes, credit, description,
  genres: [genre, ...genres], isOnline: true, isOpen: true, ...media,
  // У этих фильмов нет своих трейлеров со свободной лицензией, поэтому, как в кино, идёт трейлер другого фильма.
  trailer: ownTrailer ?? (genres.includes('комедия') ? TRAILERS.bunny : TRAILERS.sintel),
})

const anime = film('аниме')
const horror = film('ужасы', TRAILERS.zombies)

export const OPEN_ANIME = [
  anime('sol-levante', 'Соль Леванте', 'Sol Levante', 2020, 4, ['фэнтези', 'короткометражка'],
    'Акира Сайто, Production I.G, Netflix. CC BY 4.0',
    'Девушка-воин ищет легендарное место, где исполняются желания, и будит его хранителей. Нарисовано от руки в 4K.',
    commons('4/44', 'Sol Levante.webm', { frame: 60 })),
  anime('morevna', 'Моревна', 'Morevna', 2018, 10, ['фантастика', 'боевик'],
    'Morevna Project. CC BY-SA 4.0',
    'Сказка о Марье Моревне и Кощее в мире роботов будущего. Озвучка английская, субтитры русские.',
    commons('a/a7', 'Morevna Episode 3.0.2 (English).webm', { subtitles: 'ru', frame: 100 })),
  anime('pepper-carrot', 'Пеппер и Кэррот: конкурс зелий', 'Pepper&Carrot', 2017, 8, ['комедия', 'фэнтези'],
    'Morevna Project, Давид Ревуа. CC BY 4.0',
    'Юная ведьма Пеппер и её кот попадают на конкурс зелий, и всё идёт не по плану. Озвучка русская.',
    commons('8/8d', 'Morevna Project - Pepper&Carrot (animated comic) - Episode 6 - The Potion Contest (Russian variant).webm', { subtitles: 'ru' })),
  anime('ponsuke', 'Весна приходит к Понсукэ', 'Spring Comes to Ponsuke', 1934, 7, ['комедия', 'короткометражка'],
    'Икуо Оиси. Общественное достояние',
    'Чёрно-белое аниме 1934 года.',
    commons('1/10', 'Spring Comes to Ponsuke (1934).webm', { hd: false })),
  anime('namakura-gatana', 'Тупой меч', 'Namakura Gatana', 1917, 4, ['комедия', 'короткометражка'],
    'Дзюнъити Коути, музыка Кевина Маклауда. Общественное достояние, музыка CC BY 3.0',
    'Одно из самых старых сохранившихся аниме: самурай покупает меч, который ничего не режет.',
    commons('1/1d', 'Namakura Gatana with music.webm', { hd: false })),
]

export const OPEN_HORROR = [
  horror('nosferatu', 'Носферату. Симфония ужаса', 'Nosferatu', 1922, 92, ['фэнтези'],
    'Режиссёр Ф. В. Мурнау. Общественное достояние',
    'Первый великий фильм о вампире. Немое кино: надписи немецкие, субтитры русские.',
    commons('7/78', 'Nosferatu (1922).webm', { subtitles: 'ru', frame: 4560 })),
  horror('sprite-fright', 'Лесной ужас', 'Sprite Fright', 2021, 10, ['комедия', 'мультфильм'],
    'Blender Studio. CC BY 4.0',
    'Подростки мусорят в лесу, и маленькие лесные жители им мстят. Чёрная комедия, озвучка английская, субтитры русские.',
    commons('7/76', 'Sprite Fright - Blender Open Movie-full movie.webm', { subtitles: 'ru', frame: 330 })),
]
export const OPEN_FILMS = [...OPEN_ANIME, ...OPEN_HORROR]

const COPIES = {
  'Sintel': { title: 'Синтел', trailer: TRAILERS.sintel, credit: '© Blender Foundation, durian.blender.org. CC BY 3.0', ...commons('f/f1', 'Sintel movie 4K.webm', { subtitles: 'ru' }) },
  'Big Buck Bunny': { title: 'Большой Бак Банни', trailer: TRAILERS.bunny, credit: '© Blender Foundation, peach.blender.org. CC BY 3.0', ...commons('c/c0', 'Big Buck Bunny 4K.webm', { subtitles: 'ru' }) },
  'Tears of Steel': { title: 'Слёзы стали', trailer: TRAILERS.sintel, credit: '© Blender Foundation, mango.blender.org. CC BY 3.0', ...commons('c/cb', 'Tears of Steel 1080p.webm', { subtitles: 'en' }) },
}

export const getOpenFilm = (id) => OPEN_FILMS.find((film) => film.id === id)

// В списках сервер не присылает оригинальное название.
const findCopy = (movie) => COPIES[movie.originalTitle] ?? Object.values(COPIES).find((copy) => copy.title === movie.title)

/** Подпись и субтитры подходят и к нашему файлу; адрес видео меняем, только если просят копию. */
export function withOpenCopy(movie, useCopy) {
  const copy = findCopy(movie)
  if (!copy) return movie
  const { title, videoUrl, hdUrl, ...rest } = copy
  return { ...movie, ...rest, ...(useCopy && { videoUrl, hdUrl }), sceneKey: movie.sceneKey ?? movie.videoUrl }
}
export const hasOpenCopy = (movie) => Boolean(findCopy(movie))
