/** Миры, в которые можно войти через экран. */
export const WORLDS = { forest: 'Лес светлячков', sakura: 'Сад сакуры', space: 'Космос', castle: 'Туманный замок' }

const BY_GENRE = [['ужасы', 'castle'], ['триллер', 'castle'], ['фантастика', 'space'], ['аниме', 'sakura']]

export const worldOf = (genres = []) => BY_GENRE.find(([genre]) => genres.some((name) => name.toLowerCase() === genre))?.[1] ?? 'forest'
