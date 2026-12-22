# Ибрагим: каталог фильмов, импорт из TMDB и скачивание

Ветка: `feature/catalog`. Сначала прочитай `00_COMMON.md` и `01_API.md`.

Твой модуль - основа сайта: на фильмы опираются билеты, ИИ и фронтенд.

## Domain (PR до среды, 10:00)

| Класс | Поля |
|---|---|
| `Movie` | `TmdbId` (int?), `Title`, `OriginalTitle`, `Description`, `PosterUrl?`, `BackdropUrl?`, `TrailerUrl?`, `VideoUrl?`, `ReleaseDate` (DateOnly?), `DurationMinutes` (int?), `Rating` (decimal), `MovieGenres` |
| `Genre` | `TmdbId`, `Name`, `MovieGenres` |
| `MovieGenre` | `MovieId`, `GenreId` (связь многие-ко-многим, без `BaseEntity`) |

`VideoUrl` пустой - фильм нельзя смотреть онлайн, есть только трейлер и билеты.

## Application

- DTO: `MovieCardDto`, `MovieDetailsDto`, `GetGenreDto`, `UpdateMovieVideoDto`, `TmdbMovieDto`
- Фильтр: `MovieFilter : PaginationFilter` с полями `Search`, `GenreId`, `OnlineOnly`
- Интерфейсы: `IMovieRepository`, `IGenreRepository`, `ITmdbClient`, `IMovieService`, `IGenreService`

`IMovieService` содержит метод для Холова:

```csharp
Task<MovieCardDto?> FindOrImportAsync(string title, int? year, CancellationToken ct);
```

Он ищет фильм в базе. Если нет - ищет в TMDB и сохраняет. Нигде нет - возвращает `null`.
**Сделай сигнатуру в среду утром**, даже если внутри пока поиск только по базе.

## Infrastructure

- `MovieConfiguration`: уникальный индекс на `TmdbId`, индекс на `Title`, длины строк
- `GenreConfiguration`: уникальный индекс на `TmdbId`
- `MovieGenreConfiguration`: составной ключ `(MovieId, GenreId)`
- `MovieRepository`, `GenreRepository`
- `TmdbClient` через `AddHttpClient<ITmdbClient, TmdbClient>()`

### Запросы TMDB

Базовый адрес `https://api.themoviedb.org/3/`, заголовок `Authorization: Bearer <token>`, язык `language=ru-RU`.

| Что | Запрос |
|---|---|
| Жанры | `genre/movie/list` |
| Новинки | `movie/now_playing?page=1` |
| Популярные | `movie/popular?page=1` |
| Детали и трейлер | `movie/{id}?append_to_response=videos&include_video_language=ru,en` |
| Поиск | `search/movie?query=...&year=...` |

- Постер: `https://image.tmdb.org/t/p/w500` + `poster_path`
- Трейлер: в `videos.results` найди `site = YouTube` и `type = Trailer`, сохрани `https://www.youtube.com/embed/{key}`

## WebApi

`MoviesController`, `GenresController`. Маршруты в `01_API.md`.

### Скачивание: `GET /api/movies/{id}/download`

1. Найти фильм. Нет фильма или `VideoUrl` пустой - 404.
2. Взять из `VideoUrl` только имя файла через `Path.GetFileName`, чтобы нельзя было скачать чужой файл с сервера.
3. Проверить, что файл есть в `wwwroot/videos/`, иначе 404.
4. Вернуть `PhysicalFile(path, "video/mp4", $"movie-{id}.mp4", enableRangeProcessing: true)`.

`enableRangeProcessing` позволяет продолжить загрузку после обрыва. Файл читается частями и не занимает всю память.

## На что обратить внимание

- Повторный импорт не создаёт дубли: проверяй по `TmdbId`. `VideoUrl` при этом не затирай.
- Сначала импортируй жанры, потом фильмы.
- Русского описания может не быть. Тогда запроси английское или оставь пустую строку.
- TMDB не ответил - сайт работает с тем, что есть в базе. Импорт возвращает 502.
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
