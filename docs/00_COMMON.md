# SilsilaFilm: общие правила (читают все)

- **Онлайн:** смотрим фильм на сайте
- **Офлайн:** скачиваем фильм или бронируем билет в кинотеатр
- **ИИ:** подбор фильма и поиск по фото/видео

**Защита: пятница, 25 декабря.**

## Кто за что отвечает

| Кто | Модуль | Ветка |
|---|---|---|
| Абдулло | Каркас, база, вход (JWT), избранное, прогресс просмотра, PR, деплой | `feature/auth` |
| Ибрагим | Каталог фильмов, жанры, импорт из Кинопоиска, скачивание | `feature/catalog` |
| Мусо | Билеты: залы, сеансы, места, бронь | `feature/tickets` |
| Холов | ИИ: подбор по описанию, поиск по фото и видео | `feature/ai` |
| Зарина | Весь фронтенд на React | `feature/frontend` |

## Стек

- Backend: ASP.NET Core Web API, EF Core, PostgreSQL, JWT, Swagger
- Frontend: React (Vite), папка `frontend/` в этом же репозитории
- У всех **.NET 11**. Проверь: `dotnet --version`, должно начинаться с `11`

## Структура

```
Silsilafilm.tj/
  Silsilafilm.tj.slnx
  backend/src/
    Domain/          Entities, Enums. Ни от чего не зависит
    Application/     Interfaces, Services, DTOs, Responses, Filters
    Infrastructure/  Data, Configurations, Repositories, Migrations, внешние API
    WebApi/          Controllers, Middleware, Program.cs
  frontend/          React
  docs/              задачи
```

Зависимости: WebApi → Infrastructure → Application → Domain.
**Domain и Application ничего не знают про EF Core и ASP.NET.**

## Общие классы (создаёт Абдулло, остальные используют)

```csharp
public abstract class BaseEntity
{
    public int Id { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}
```

- `Response<T>`: `StatusCode`, `Message`, `Data`
- `PagedResponse<T>`: `Data`, `PageNumber`, `PageSize`, `TotalRecords`, `TotalPages`
- `PaginationFilter`: `PageNumber` (от 1), `PageSize` (от 1 до 50)
- `User.GetUserId()`: id пользователя из токена, для контроллеров

## Правила кода

1. Наружу отдаём только DTO, никогда не entity.
2. Контроллер тонкий: принял запрос → вызвал сервис → вернул `StatusCode(result.StatusCode, result)`.
3. Всё, что ходит в базу или сеть: `async`, суффикс `Async`, параметр `CancellationToken`.
4. Чтение из базы: `AsNoTracking()`.
5. Настройка таблиц только через `IEntityTypeConfiguration<T>`, без атрибутов в Domain.
6. `UserId` берём **из токена**, а не из тела запроса. Иначе можно действовать от чужого имени.
7. Время храним в UTC: `DateTime.UtcNow`. PostgreSQL выдаст ошибку на локальное время.
8. Один класс - один файл. Код и имена на английском.

## Чтобы не было конфликтов

- **Миграции создаёт только Абдулло.** Нужно новое поле - напиши ему.
- `DataContext` и `Program.cs` меняет только Абдулло.
- Свои сервисы регистрируй в своём файле: `AddCatalogModule()`, `AddTicketsModule()`, `AddAiModule()` в `Infrastructure/Modules/`.
- Работай только в папках своего модуля.

## Git

1. Перед работой: `git checkout dev`, `git pull`, затем переход в свою ветку и `git merge dev`.
2. Коммиты маленькие, на английском: `feat: add movie search`, `fix: prevent double booking`.
3. PR только в `dev`, проверяет Абдулло. В `main` и `dev` напрямую не пушим.
4. Перед PR `dotnet build` проходит без ошибок, эндпоинты проверены в Swagger.
5. **Ключи и пароли не попадают в GitHub.** Только User Secrets:
   `dotnet user-secrets set "Kinopoisk:ApiKey" "..." --project backend/src/WebApi`

## График

| Когда | Что |
|---|---|
| Вт, вечер | Абдулло: репозиторий, 4 проекта, общие классы |
| Ср, 10:00 | Все backend: PR **только с entity и configuration** |
| Ср, 11:00 | Абдулло: первая миграция. Все делают `git pull` |
| Ср, 20:00 | Первый рабочий PR от каждого, всё собрано в `dev` |
| Чт, 14:00 | **Стоп новым функциям.** Дальше только баги |
| Чт, 17:00 | Деплой |
| Чт, 19:00 | Две репетиции и запись демо на видео |
| Пт | Проверка и защита. Код не трогаем |

Застрял на 30 минут - пиши в группу, не сиди молча.

## Какие фильмы показываем

Целиком (просмотр и скачивание) - только фильмы со свободной лицензией. У новинок - карточка, трейлер и билеты. Пиратские копии не добавляем.

## Если не успеваем, убираем по порядку

Избранное → поиск по видео → «продолжить просмотр».
**Не трогаем:** вход, каталог, плеер, бронь места, поиск по фото.
