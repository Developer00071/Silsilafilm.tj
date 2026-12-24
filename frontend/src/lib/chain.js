/** Связи между фильмами: у пары считаем общие жанры. Редкий жанр связывает сильнее частого. */
export function buildChain(movies, linksPerMovie = 2) {
  const counts = new Map()
  for (const movie of movies) for (const genre of movie.genres) counts.set(genre, (counts.get(genre) ?? 0) + 1)
  const pairs = []
  movies.forEach((a, i) => movies.slice(i + 1).forEach((b, k) => {
    const shared = a.genres.filter((genre) => b.genres.includes(genre))
    if (shared.length) pairs.push({ a: i, b: i + 1 + k, shared, weight: shared.reduce((sum, genre) => sum + 1 / counts.get(genre), 0) })
  }))
  pairs.sort((x, y) => y.weight - x.weight)
  const degree = movies.map(() => 0)
  const group = movies.map((_, i) => i)
  const root = (i) => (group[i] === i ? i : (group[i] = root(group[i])))
  const links = []
  const take = (pair) => {
    links.push(pair)
    degree[pair.a]++
    degree[pair.b]++
    group[root(pair.a)] = root(pair.b)
  }
  // Сначала связываем всех, у кого есть общие жанры, потом добавляем самые сильные связи.
  for (const pair of pairs) if (root(pair.a) !== root(pair.b)) take(pair)
  for (const pair of pairs) if (!links.includes(pair) && degree[pair.a] < linksPerMovie && degree[pair.b] < linksPerMovie) take(pair)
  return links
}

export const neighbours = (links, index) =>
  links.flatMap((link) => (link.a === index ? [{ index: link.b, shared: link.shared }] : link.b === index ? [{ index: link.a, shared: link.shared }] : []))
