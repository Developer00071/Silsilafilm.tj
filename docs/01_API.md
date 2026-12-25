# SilsilaFilm: контракт API

Договор между backend и React. **Маршруты и имена полей не меняем без сообщения в группу.** Пока backend не готов, Зарина использует эти примеры как тестовые данные.

## Общее

- JSON в camelCase, даты в UTC: `2026-12-24T14:00:00Z`
- Токен: заголовок `Authorization: Bearer <token>`
- Любой ответ:

```json
{ "statusCode": 200, "message": "OK", "data": {} }
```

- Коды: `400` неверные данные, `401` нет токена, `403` нет прав, `404` не найдено, `409` конфликт (место занято, email занят), `429` лимит ИИ, `502` внешний сервис не ответил

Доступ: 🌐 всем, 🔑 нужен вход, 👑 только Admin.

## Вход (Абдулло)

| Метод | Маршрут | Доступ | Тело |
|---|---|---|---|
| POST | `/api/auth/register` | 🌐 | `{ fullName, email, password }` |
| POST | `/api/auth/login` | 🌐 | `{ email, password }` |
| GET | `/api/users/me` | 🔑 | - |

`data` у register и login:

```json
{ "token": "eyJ...", "user": { "id": 1, "fullName": "Ali", "email": "ali@mail.com", "role": "User" } }
```

`data` у `/api/users/me` - только объект `user`.

После регистрации на почту уходит письмо. Почта задаётся в User Secrets: `Email:Address` и `Email:Password` (пароль приложения Gmail). Без них регистрация работает, но письма не отправляются.

## Админка (Абдулло)

Все маршруты только для роли Admin.

| Метод | Маршрут | Тело / ответ |
|---|---|---|
| GET | `/api/admin/stats` | пользователи, фильмы, подписки, билеты, суммы |
| GET | `/api/admin/users?search=&pageNumber=&pageSize=` | `[{ id, fullName, email, isAdmin, hasSubscription, ticketsCount, createdAt }]` |
| PUT | `/api/admin/users/{id}/role` | `{ isAdmin }`. Действует после нового входа. Свою роль менять нельзя |
| GET | `/api/admin/showtimes` | `[{ id, movieTitle, hallName, startsAt, price, soldSeats, totalSeats }]` |
| DELETE | `/api/admin/showtimes/{id}` | проданы билеты - 409 |
| PUT | `/api/admin/movies/{id}` | `{ title, description, trailerUrl, videoUrl }` |
| DELETE | `/api/admin/movies/{id}` | вместе с сеансами; проданы билеты - 409 |

## Подписка (Абдулло)

| Метод | Маршрут | Доступ | Тело / ответ |
|---|---|---|---|
| GET | `/api/subscriptions/plans` | 🌐 | `[{ id, title, months, price }]` |
| GET | `/api/subscriptions/my` | 🔑 | `{ isActive, planTitle, endsAt }`, без подписки `isActive: false` |
| POST | `/api/subscriptions` | 🔑 | `{ planId }`. Подписка уже действует - 409 |

Оплата тестовая: подписка включается сразу, карту не спрашиваем.

## Избранное и прогресс (Абдулло)

| Метод | Маршрут | Доступ | Тело / ответ |
|---|---|---|---|
| GET | `/api/favorites` | 🔑 | список `MovieCard` |
| POST | `/api/favorites/{movieId}` | 🔑 | - |
| DELETE | `/api/favorites/{movieId}` | 🔑 | - |
| GET | `/api/watch-progress` | 🔑 | список `{ movie: MovieCard, positionSeconds, durationSeconds }` |
| GET | `/api/watch-progress/{movieId}` | 🔑 | `{ positionSeconds, durationSeconds }`, если не смотрел - нули |
| PUT | `/api/watch-progress/{movieId}` | 🔑 | `{ positionSeconds, durationSeconds }` |

## Фильмы (Ибрагим)

| Метод | Маршрут | Доступ | Описание |
|---|---|---|---|
| GET | `/api/movies` | 🌐 | `?search=&genreId=&onlineOnly=&pageNumber=1&pageSize=20` |
| GET | `/api/movies/new` | 🌐 | 12 новинок, список `MovieCard` |
| GET | `/api/movies/{id}` | 🌐 | `MovieDetails` |
| GET | `/api/movies/{id}/watch` | 🔑 + подписка | `{ videoUrl, downloadUrl }` - ссылки с токеном на 6 часов. Нет подписки - 403, нет видео - 404 |
| GET | `/api/movies/{id}/download?token=` | по токену | файл MP4 (не JSON). Адрес берём из `/watch` |
| GET | `/api/genres` | 🌐 | `[{ id, name }]` |
| POST | `/api/movies/find` | 🔑 | `{ title }`. Ищет в Кинопоиске, добавляет в каталог и отдаёт до 5 `MovieCard`. До 6 раз в минуту |
| POST | `/api/movies/import` | 👑 | загрузить фильмы из Кинопоиска |
| PUT | `/api/movies/{id}/video` | 👑 | `{ videoUrl }` |

`MovieCard`:

```json
{ "id": 5, "title": "Sintel", "posterUrl": "https://...", "releaseYear": 2010, "rating": 7.5, "isOnline": true, "genres": ["Фэнтези"] }
```

`MovieDetails` - всё из `MovieCard` и ещё:

```json
{ "originalTitle": "Sintel", "description": "...", "backdropUrl": "https://...", "durationMinutes": 15, "trailerUrl": "https://www.youtube.com/embed/...", "videoUrl": "/videos/sintel.mp4" }
```

`videoUrl` здесь только показывает, что фильм есть онлайн. Сам файл `/videos/*.mp4` без токена не открывается (403): адрес для плеера даёт `/api/movies/{id}/watch`.

`trailerUrl`, `videoUrl`, `posterUrl`, `backdropUrl`, `releaseYear` и `durationMinutes` могут быть `null`.

`GET /api/movies` возвращает страницу. Поля страницы лежат рядом с `data`:

```json
{ "statusCode": 200, "message": "OK", "data": [], "pageNumber": 1, "pageSize": 20, "totalRecords": 57, "totalPages": 3 }
```

## Билеты (Мусо)

| Метод | Маршрут | Доступ | Описание |
|---|---|---|---|
| GET | `/api/halls` | 🌐 | `[{ id, name, rows, seatsPerRow }]` |
| GET | `/api/showtimes` | 🌐 | `?movieId=&date=2026-12-24`, только будущие |
| GET | `/api/showtimes/{id}/seats` | 🌐 | схема зала |
| POST | `/api/showtimes` | 👑 | `{ movieId, hallId, startsAt, price }` |
| POST | `/api/tickets` | 🔑 | купить места |
| GET | `/api/tickets/my` | 🔑 | мои билеты |

Сеанс:

```json
{ "id": 3, "movieId": 5, "movieTitle": "Sintel", "hallName": "Зал 1", "startsAt": "2026-12-24T14:00:00Z", "price": 40 }
```

Схема зала (приходят только занятые места, остальные свободны):

```json
{ "showtimeId": 3, "rows": 8, "seatsPerRow": 10, "price": 40, "takenSeats": [{ "row": 2, "seat": 5 }] }
```

Покупка, тело запроса:

```json
{ "showtimeId": 3, "seats": [{ "row": 4, "seat": 6 }, { "row": 4, "seat": 7 }] }
```

Ответ покупки и `/api/tickets/my` - список билетов:

```json
{ "id": 11, "code": "a1b2c3...", "movieTitle": "Sintel", "hallName": "Зал 1", "startsAt": "2026-12-24T14:00:00Z", "row": 4, "seat": 6, "price": 40 }
```

## ИИ (Холов)

| Метод | Маршрут | Доступ | Тело |
|---|---|---|---|
| POST | `/api/ai/recommend` | 🔑 | `{ "text": "лёгкая комедия на вечер" }` |
| POST | `/api/ai/search-by-media` | 🔑 | `multipart/form-data`, поле `file` |

Подбор, `data`:

```json
[{ "movie": { "id": 5, "title": "..." }, "reason": "Добрая и короткая, подойдёт для вечера" }]
```

Поиск по фото/видео, `data` (от 0 до 3 вариантов, лучший первый):

```json
[{ "title": "Inception", "year": 2010, "confidence": 0.92, "movie": { "id": 8, "title": "Начало" } }]
```

`movie` - полный `MovieCard` или `null`, если фильма нет в каталоге.
Файлы: фото JPG/PNG/WEBP до 5 МБ, видео MP4 до 10 МБ.
