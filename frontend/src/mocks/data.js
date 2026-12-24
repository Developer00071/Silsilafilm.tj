// Те же фильмы, что в MovieSeedData.cs, в формате docs/01_API.md.
const poster = (id) => `https://kinopoiskapiunofficial.tech/images/posters/kp/${id}.jpg`

const movie = (id, title, originalTitle, releaseYear, durationMinutes, rating, genres, description, extra = {}) => ({
  id, title, originalTitle, releaseYear, durationMinutes, rating, genres, description,
  posterUrl: extra.kp ? poster(extra.kp) : null,
  backdropUrl: null,
  trailerUrl: extra.trailer ? `https://www.youtube.com/embed/${extra.trailer}` : null,
  videoUrl: extra.video ?? null,
  isOnline: Boolean(extra.video),
})

export const movies = [
  movie(1, 'Синтел', 'Sintel', 2010, 15, 7.5, ['мультфильм', 'фэнтези', 'короткометражка'],
    'Девушка по имени Синтел ищет по всему миру своего друга, маленького дракона. © Blender Foundation, CC BY 3.0.',
    { trailer: 'eRsGyueVLvQ', video: '/videos/sintel.mp4' }),
  movie(2, 'Большой Бак Банни', 'Big Buck Bunny', 2008, 10, 6.5, ['мультфильм', 'комедия', 'короткометражка'],
    'Добродушный кролик терпел долго, но трое хулиганов всё-таки вывели его из себя. © Blender Foundation, CC BY 3.0.',
    { trailer: 'aqz-KE-bpKQ', video: '/videos/big-buck-bunny.mp4' }),
  movie(3, 'Слёзы стали', 'Tears of Steel', 2012, 12, 5.5, ['фантастика', 'короткометражка'],
    'Группа учёных и бойцов пытается спасти мир от роботов в Амстердаме будущего. © Blender Foundation, CC BY 3.0.',
    { trailer: 'R6MlUcmOul8', video: '/videos/tears-of-steel.mp4' }),
  movie(4, 'Матрица', 'The Matrix', 1999, 136, 8.5, ['фантастика', 'боевик'],
    'Программист узнаёт, что привычный ему мир - компьютерная симуляция, и присоединяется к тем, кто с ней борется.', { kp: 301 }),
  movie(5, 'Начало', 'Inception', 2010, 148, 8.7, ['фантастика', 'боевик', 'триллер', 'драма'],
    'Мастер кражи секретов из чужих снов получает обратное задание: внушить человеку новую идею.', { kp: 447301 }),
  movie(6, 'Интерстеллар', 'Interstellar', 2014, 169, 8.7, ['фантастика', 'драма', 'приключения'],
    'Земля умирает, и бывший пилот отправляется сквозь червоточину искать человечеству новый дом.', { kp: 258687 }),
  movie(7, 'Тёмный рыцарь', 'The Dark Knight', 2008, 152, 8.5, ['фантастика', 'боевик', 'триллер', 'криминал', 'драма'],
    'Бэтмен сталкивается с Джокером, преступником, которому нужен только хаос.', { kp: 111543 }),
  movie(8, 'Форрест Гамп', 'Forrest Gump', 1994, 142, 8.9, ['драма', 'комедия', 'мелодрама'],
    'Простодушный человек с добрым сердцем становится участником главных событий своей эпохи.', { kp: 448 }),
  movie(9, 'Побег из Шоушенка', 'The Shawshank Redemption', 1994, 142, 9.1, ['драма'],
    'Невиновный банкир попадает в суровую тюрьму, но не теряет надежду.', { kp: 326 }),
  movie(10, '1+1', 'Intouchables', 2011, 112, 8.8, ['драма', 'комедия'],
    'Богатый аристократ в инвалидном кресле нанимает помощником парня с окраины, и оба меняются.', { kp: 535341 }),
  movie(11, 'Унесённые призраками', 'Sen to Chihiro no Kamikakushi', 2001, 125, 8.5, ['аниме', 'мультфильм', 'фэнтези', 'приключения'],
    'Девочка Тихиро попадает в мир духов и должна спасти родителей, которых превратили в свиней.', { kp: 370 }),
  movie(12, 'Ходячий замок', 'Howl no Ugoku Shiro', 2004, 119, 8.4, ['аниме', 'мультфильм', 'фэнтези', 'приключения'],
    'Злая ведьма превращает Софи в старушку, и помочь ей может только чародей из замка на ножках.', { kp: 49684 }),
  movie(13, 'Твоё имя', 'Kimi no Na wa', 2016, 106, 8.3, ['аниме', 'мультфильм', 'фэнтези', 'мелодрама', 'драма'],
    'Парень из Токио и девушка из деревни просыпаются в телах друг друга и пытаются встретиться.', { kp: 958722 }),
  movie(14, 'Мой сосед Тоторо', 'Tonari no Totoro', 1988, 86, 8.2, ['аниме', 'мультфильм', 'фэнтези', 'семейный'],
    'Две сестры переезжают в деревню и знакомятся с огромным добрым духом леса.'),
  movie(15, 'Принцесса Мононоке', 'Mononoke-hime', 1997, 133, 8.3, ['аниме', 'мультфильм', 'фэнтези', 'приключения'],
    'Юный воин оказывается посреди войны между людьми и древними богами леса.'),
]

export const genres = [...new Set(movies.flatMap((m) => m.genres))].sort().map((name, i) => ({ id: i + 1, name }))

const HOURS_UTC = [5, 8, 11, 14, 16.5]
export const showtimes = [0, 1, 2]
  .flatMap((day) => HOURS_UTC.map((hour) => {
    const date = new Date()
    date.setUTCHours(0, 0, 0, 0)
    return new Date(+date + (day * 24 + hour) * 3600_000)
  }))
  .filter((date) => date > new Date())
  .map((date, i) => ({
    id: i + 1,
    movieId: movies[i % movies.length].id,
    movieTitle: movies[i % movies.length].title,
    hallName: 'Зал 1',
    startsAt: date.toISOString(),
    price: 40,
  }))
