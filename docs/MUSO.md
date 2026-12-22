# Мусо: билеты в кинотеатр

Ветка: `feature/tickets`. Сначала прочитай `00_COMMON.md` и `01_API.md`.

Главное в твоём модуле: **одно место нельзя продать дважды**. Об этом точно спросят на защите.

## Domain (PR до среды, 10:00)

| Класс | Поля |
|---|---|
| `Hall` | `Name`, `Rows`, `SeatsPerRow` |
| `Showtime` | `MovieId`, `HallId`, `StartsAt` (UTC), `Price` (decimal), навигации `Movie`, `Hall`, `Tickets` |
| `Ticket` | `ShowtimeId`, `UserId`, `Row`, `Seat`, `Price`, `Code` |

- Сеанс называется `Showtime`, а не `Session`: это имя уже занято в ASP.NET.
- Отдельной таблицы мест нет: зал знает число рядов и мест, билет хранит `Row` и `Seat`.
- `Price` копируем в билет, чтобы старые билеты не менялись при смене цены.

## Application

- DTO: `GetHallDto`, `CreateShowtimeDto`, `GetShowtimeDto`, `SeatDto`, `ShowtimeSeatsDto`, `BuyTicketsDto`, `GetTicketDto`
- Интерфейсы: `IHallRepository`, `IShowtimeRepository`, `ITicketRepository`
- Сервисы: `HallService`, `ShowtimeService`, `TicketService` и их интерфейсы

## Infrastructure

- `HallConfiguration`, `ShowtimeConfiguration` (индекс на `StartsAt`), `TicketConfiguration`
- `HallRepository`, `ShowtimeRepository`, `TicketRepository`

Самая важная строка модуля:

```csharp
builder.HasIndex(t => new { t.ShowtimeId, t.Row, t.Seat }).IsUnique();
```

Также уникальный индекс на `Code`.

## WebApi

`HallsController`, `ShowtimesController`, `TicketsController`. Маршруты в `01_API.md`.

## Как работает покупка

1. Проверить список: от 1 до 6 мест, без повторов.
2. Найти сеанс. Нет - 404, уже начался - 400.
3. Проверить, что ряд и место есть в зале.
4. Создать все билеты и сохранить **одним** `SaveChangesAsync`. Тогда купятся либо все места, либо ни одного.
5. Сработал уникальный индекс - вернуть 409 «Место уже занято».

Почему мало проверки «место свободно?»: два человека могут пройти её одновременно. Остановит их только индекс в базе.

Ошибку лови в `TicketRepository`, потому что Application не знает про EF Core:

```csharp
catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: "23505" })
{
    return false; // место уже занято
}
```

## На что обратить внимание

- `Code` создавай через `Guid.NewGuid().ToString("N")`, чтобы билет нельзя было угадать.
- `/api/tickets/my` возвращает билеты только текущего пользователя.
- Цену бери из сеанса, а не из запроса, иначе билет купят за 0.
- Реальной оплаты нет. На защите говорим: «оплата подключается следующим этапом».
- Новый сеанс: дата в будущем, цена больше 0, фильм и зал существуют.

## Тестовые данные

1 зал (8 рядов по 10 мест) и сеансы на 24-27 декабря. Времени начала нужно несколько, чтобы на защите в пятницу были **будущие** сеансы.

## Готово, когда

- [ ] Список сеансов и схема зала приходят по контракту
- [ ] Покупка нескольких мест работает
- [ ] Повторная покупка того же места даёт 409
- [ ] Проверено двумя запросами одновременно: билет получил только один
- [ ] «Мои билеты» показывает только свои

**Если остаётся время:** QR-код билета. Backend менять не нужно, Зарина рисует его из `code`.
