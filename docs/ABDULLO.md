# Абдулло: каркас, вход, избранное, прогресс, PR и деплой

Ветка: `feature/auth`. Сначала прочитай `00_COMMON.md` и `01_API.md`.

**Каркас нужен первым: без него команда не начнёт.**

## Шаг 1. Каркас (вторник, вечер)

- [ ] Репозиторий, ветки `main` и `dev`, `.gitignore` для .NET и Node, доступ всем пятерым
- [ ] Защита `main` и `dev`: только через PR
- [ ] 4 проекта и ссылки между ними
- [ ] `BaseEntity`, `Response<T>`, `PagedResponse<T>`, `PaginationFilter`
- [ ] `DataContext` с `ApplyConfigurationsFromAssembly(...)`
- [ ] Пустые `AddCatalogModule()`, `AddTicketsModule()`, `AddAiModule()`, вызваны в `AddInfrastructure()`
- [ ] Глобальный middleware ошибок: в лог полный текст, клиенту только «Внутренняя ошибка»
- [ ] Swagger с кнопкой Authorize, CORS для `http://localhost:5173`
- [ ] Ключи Kinopoisk API и Gemini получены и **отвечают из вашей сети**. Передать лично, не через GitHub

## Шаг 2. База (среда, 10:00-11:00)

- [ ] Принять PR с entity от Ибрагима, Мусо и Холова
- [ ] Добавить все `DbSet` в `DataContext`
- [ ] Миграция `InitialCreate`, проверка на чистой базе
- [ ] Тестовые данные: админ и 10 фильмов, чтобы никто не ждал импорт

## Domain

| Класс | Поля |
|---|---|
| `User` | `FullName`, `Email`, `PasswordHash`, `Role` |
| `UserRole` (enum) | `User`, `Admin` |
| `Favorite` | `UserId`, `MovieId` |
| `WatchProgress` | `UserId`, `MovieId`, `PositionSeconds`, `DurationSeconds` |

## Application

- DTO: `RegisterDto`, `LoginDto`, `AuthResultDto`, `GetUserDto`, `UpdateWatchProgressDto`, `GetWatchProgressDto`
- Интерфейсы: `IUserRepository`, `IFavoriteRepository`, `IWatchProgressRepository`, `IPasswordHasher`, `IJwtTokenService`
- Сервисы: `AuthService`, `FavoriteService`, `WatchProgressService` и их интерфейсы

## Infrastructure

- `UserConfiguration`: уникальный индекс на `Email`
- `FavoriteConfiguration`, `WatchProgressConfiguration`: уникальный индекс на `(UserId, MovieId)`
- Репозитории, `PasswordHasher`, `JwtTokenService`

## WebApi

`AuthController`, `UsersController`, `FavoritesController`, `WatchProgressController`

## На что обратить внимание

- Пароль хранится только как хеш (BCrypt или `PasswordHasher`).
- Email приводим к нижнему регистру, иначе `Ali@` и `ali@` станут разными людьми.
- При неверном входе один ответ: «Неверный email или пароль». Не подсказываем, что именно не так.
- Роль при регистрации всегда `User`. Не принимай её из запроса, иначе любой станет админом.
- JWT-ключ не короче 32 символов, хранится в User Secrets.
- Прогресс: `PUT` обновляет запись, если она есть, иначе создаёт.

## Роль тимлида

- [ ] Проверять PR в течение часа
- [ ] Каждый вечер запускать `dev` целиком
- [ ] Четверг, 17:00: деплой, проверка всех сценариев
- [ ] Четверг, 19:00: репетиция и запись демо

Не успеваешь с избранным и прогрессом - отдай их тому, кто закончил раньше.

## Готово, когда

- [ ] Новый человек запускает проект по README за 10 минут
- [ ] Регистрация, вход и `/api/users/me` работают
- [ ] Без токена закрытые маршруты дают 401, обычному пользователю админские дают 403
