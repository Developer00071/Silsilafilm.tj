using System.Net;
using System.Text.RegularExpressions;
using Application.DTOs.Admin;
using Application.Filters;
using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Application.Responses;

namespace Application.Services;

public partial class AdminService(IAdminRepository repository) : IAdminService
{
    public async Task<Response<AdminStatsDto>> GetStatsAsync(CancellationToken ct) =>
        Response<AdminStatsDto>.Success(await repository.GetStatsAsync(ct));

    public async Task<PagedResponse<AdminUserDto>> GetUsersAsync(UserFilter filter, CancellationToken ct)
    {
        var (users, totalRecords) = await repository.GetUsersAsync(filter, ct);
        return PagedResponse<AdminUserDto>.Success(users, filter.PageNumber, filter.PageSize, totalRecords);
    }

    public async Task<Response<object?>> UpdateRoleAsync(int adminId, int userId, UpdateUserRoleDto dto, CancellationToken ct)
    {
        // Otherwise the platform could be left without an admin.
        if (adminId == userId)
            return Response<object?>.Fail(HttpStatusCode.BadRequest, "Свою роль изменить нельзя");

        return await repository.UpdateRoleAsync(userId, dto.IsAdmin, ct)
            ? Response<object?>.Success(null, "Роль изменена")
            : Response<object?>.Fail(HttpStatusCode.NotFound, "Пользователь не найден");
    }

    public async Task<Response<List<AdminShowtimeDto>>> GetUpcomingShowtimesAsync(CancellationToken ct) =>
        Response<List<AdminShowtimeDto>>.Success(await repository.GetUpcomingShowtimesAsync(ct));

    public async Task<Response<object?>> UpdateMovieAsync(int id, UpdateMovieDto dto, CancellationToken ct)
    {
        string? trailerUrl = null;

        if (!string.IsNullOrWhiteSpace(dto.TrailerUrl))
        {
            // Only YouTube is shown on the site, any form of its link is accepted.
            var match = YouTubeRegex().Match(dto.TrailerUrl.Trim());

            if (!match.Success)
                return Response<object?>.Fail(HttpStatusCode.BadRequest, "Трейлер: нужна ссылка на видео YouTube");

            trailerUrl = $"https://www.youtube.com/embed/{match.Groups[1].Value}";
        }

        var movie = new UpdateMovieDto
        {
            Title = dto.Title.Trim(),
            Description = dto.Description?.Trim(),
            TrailerUrl = trailerUrl,
            VideoUrl = string.IsNullOrWhiteSpace(dto.VideoUrl) ? null : dto.VideoUrl
        };

        return await repository.UpdateMovieAsync(id, movie, ct)
            ? Response<object?>.Success(null, "Фильм сохранён")
            : Response<object?>.Fail(HttpStatusCode.NotFound, "Фильм не найден");
    }

    public async Task<Response<object?>> DeleteShowtimeAsync(int id, CancellationToken ct) =>
        ToResponse(await repository.DeleteShowtimeAsync(id, ct), "Сеанс удалён", "Сеанс не найден",
            "На этот сеанс уже проданы билеты");

    public async Task<Response<object?>> DeleteMovieAsync(int id, CancellationToken ct) =>
        ToResponse(await repository.DeleteMovieAsync(id, ct), "Фильм удалён", "Фильм не найден",
            "На этот фильм уже проданы билеты");

    private static Response<object?> ToResponse(DeleteOutcome outcome, string deleted, string notFound, string hasTickets) =>
        outcome switch
        {
            DeleteOutcome.Deleted => Response<object?>.Success(null, deleted),
            DeleteOutcome.HasTickets => Response<object?>.Fail(HttpStatusCode.Conflict, hasTickets),
            _ => Response<object?>.Fail(HttpStatusCode.NotFound, notFound)
        };

    [GeneratedRegex(@"^https?://(?:www\.|m\.)?(?:youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/)|youtu\.be/)([\w-]{11})(?![\w-])")]
    private static partial Regex YouTubeRegex();
}
