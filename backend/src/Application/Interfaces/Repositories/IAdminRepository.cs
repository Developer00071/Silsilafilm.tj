using Application.DTOs.Admin;
using Application.Filters;

namespace Application.Interfaces.Repositories;

public interface IAdminRepository
{
    Task<AdminStatsDto> GetStatsAsync(CancellationToken ct);
    Task<(List<AdminUserDto> Users, int TotalRecords)> GetUsersAsync(UserFilter filter, CancellationToken ct);
    Task<bool> UpdateRoleAsync(int userId, bool isAdmin, CancellationToken ct);
    Task<List<AdminShowtimeDto>> GetUpcomingShowtimesAsync(CancellationToken ct);
    Task<bool> UpdateMovieAsync(int id, UpdateMovieDto dto, CancellationToken ct);
    Task<DeleteOutcome> DeleteShowtimeAsync(int id, CancellationToken ct);

    /// <summary>Deletes the movie with its showtimes. Nothing is deleted when a ticket was sold.</summary>
    Task<DeleteOutcome> DeleteMovieAsync(int id, CancellationToken ct);
}
