# Ибрагим: каталог фильмов, импорт из Кинопоиска и скачивание

Ветка: `feature/catalog`. Сначала прочитай `00_COMMON.md` и `01_API.md`.

Твой модуль - основа сайта: на фильмы опираются билеты, ИИ и фронтенд.

## Domain (PR до среды, 10:00)

| Класс | Поля |
|---|---|
| `Movie` | `ExternalId` (int?, id Кинопоиска), `Title`, `OriginalTitle`, `Description`, `PosterUrl?`, `BackdropUrl?`, `TrailerUrl?`, `VideoUrl?`, `ReleaseYear` (int?), `PremiereDate` (DateOnly?), `DurationMinutes` (int?), `Rating` (decimal), `MovieGenres` |
| `Genre` | `Name`, `MovieGenres` |
| `MovieGenre` | `MovieId`, `GenreId` (связь многие-ко-многим, без `BaseEntity`) |

`VideoUrl` пустой - фильм нельзя смотреть онлайн, есть только трейлер и билеты.

## Application

- DTO: `MovieCardDto`, `MovieDetailsDto`, `GetGenreDto`, `UpdateMovieVideoDto`, `MovieInfoDto`
- Фильтр: `MovieFilter : PaginationFilter` с полями `Search`, `GenreId`, `OnlineOnly`
- Интерфейсы: `IMovieRepository`, `IGenreRepository`, `IMovieInfoClient`, `IMovieService`, `IGenreService`

`IMovieService` содержит метод для Холова:

```csharp
Task<MovieCardDto?> FindOrImportAsync(string title, int? year, CancellationToken ct);
```

Он ищет фильм в базе. Если нет - ищет в Кинопоиске и сохраняет. Нигде нет - возвращает `null`.
**Сделай сигнатуру в среду утром**, даже если внутри пока поиск только по базе.

## Infrastructure

- `MovieConfiguration`: уникальный индекс на `ExternalId`, индекс на `Title`, длины строк
- `GenreConfiguration`: уникальный индекс на `Name`
- `MovieGenreConfiguration`: составной ключ `(MovieId, GenreId)`
- `MovieRepository`, `GenreRepository`
- `KinopoiskClient` через `AddHttpClient<IMovieInfoClient, KinopoiskClient>()`

### Запросы к Kinopoisk API Unofficial

Адрес `https://kinopoiskapiunofficial.tech`, заголовок `X-API-KEY: <ключ>`.
Ключ хранится в User Secrets: `Kinopoisk:ApiKey`. Документация (Swagger): `https://kinopoiskapiunofficial.tech/documentation/api/`

| Что | Запрос | Где список |
|---|---|---|
| Новинки | `/api/v2.2/films/premieres?year=2026&month=DECEMBER` | `items` |
| Популярные | `/api/v2.2/films/collections?type=TOP_POPULAR_MOVIES&page=1` | `items` |
| Детали | `/api/v2.2/films/{id}` | один объект |
| Трейлеры | `/api/v2.2/films/{id}/videos` | `items` |
| Поиск | `/api/v2.1/films/search-by-keyword?keyword=...&page=1` | `films` |

**Сначала сверь пути и поля в Swagger**, потом пиши DTO. Запрос деталей проверен, он работает.

Как переносить поля:

| Кинопоиск | Наш `Movie` |
|---|---|
| `kinopoiskId` (в поиске `filmId`) | `ExternalId` |
| `nameRu`, если пусто - `nameEn` или `nameOriginal` | `Title` |
| `nameOriginal`, если пусто - `nameEn` | `OriginalTitle` |
| `posterUrl` / `coverUrl` | `PosterUrl` / `BackdropUrl` |
| `year` | `ReleaseYear` |
| `premiereRu` (только в новинках) | `PremiereDate` |
| `filmLength` | `DurationMinutes` |
| `ratingKinopoisk`, если пусто - 0 | `Rating` |
| `genres[].genre` | `Genre.Name` |

- Трейлер: возьми видео, где `site` = `YOUTUBE`. Ссылку переведи в вид `https://www.youtube.com/embed/{код}`, иначе плеер на сайте её не покажет.
- `/api/movies/new`: сортировка по `PremiereDate`, затем по `ReleaseYear`, новые первыми.

### Лимит: 500 запросов в сутки

- На один фильм уходит 2 запроса: детали и трейлер. 60 фильмов - это около 120 запросов.
- Уже загруженные фильмы повторно не запрашивай.
- Между запросами пауза 200-300 мс, иначе придёт 429.
- Сайт всегда читает фильмы из нашей базы, а не напрямую из Кинопоиска.

## WebApi

`MoviesController`, `GenresController`. Маршруты в `01_API.md`.

### Скачивание: `GET /api/movies/{id}/download`

1. Найти фильм. Нет фильма или `VideoUrl` пустой - 404.
2. Взять из `VideoUrl` только имя файла через `Path.GetFileName`, чтобы нельзя было скачать чужой файл с сервера.
3. Проверить, что файл есть в `wwwroot/videos/`, иначе 404.
4. Вернуть `PhysicalFile(path, "video/mp4", $"movie-{id}.mp4", enableRangeProcessing: true)`.

`enableRangeProcessing` позволяет продолжить загрузку после обрыва. Файл читается частями и не занимает всю память.

## На что обратить внимание

- Повторный импорт не создаёт дубли: проверяй по `ExternalId`. `VideoUrl` при этом не затирай.
- Жанры приходят вместе с фильмом. Есть такой `Name` в базе - используй его, нет - создай.
- Любое поле может прийти пустым (`null`). Нет описания - сохрани пустую строку.
- Кинопоиск не ответил - сайт работает с тем, что есть в базе. Импорт возвращает 502.
- Поиск без учёта регистра: `EF.Functions.ILike`, по `Title` и `OriginalTitle`.
- В списке используй `Select` сразу в DTO, чтобы не грузить лишнее.

## Фильмы для онлайн-просмотра

Только со свободной лицензией: Big Buck Bunny, Sintel, Tears of Steel, Elephants Dream (Blender Foundation).
Файлы MP4 лежат в `wwwroot/videos/`. **В Git их не добавляй**, передай Абдулло отдельно. Авторов укажи в описании.

## Готово, когда

- [ ] Импорт даёт 50+ фильмов с постерами и жанрами
- [ ] Поиск, фильтр по жанру и страницы работают
- [ ] Повторный импорт не создаёт дублей
- [ ] 3-4 фильма имеют `VideoUrl`, играют и скачиваются
- [ ] `FindOrImportAsync` работает, Холов проверил
