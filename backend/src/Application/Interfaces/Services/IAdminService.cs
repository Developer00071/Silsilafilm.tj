using Application.DTOs.Admin;
using Application.Filters;
using Application.Responses;

namespace Application.Interfaces.Services;

public interface IAdminService
{
    Task<Response<AdminStatsDto>> GetStatsAsync(CancellationToken ct);
    Task<PagedResponse<AdminUserDto>> GetUsersAsync(UserFilter filter, CancellationToken ct);
    Task<Response<object?>> UpdateRoleAsync(int adminId, int userId, UpdateUserRoleDto dto, CancellationToken ct);
    Task<Response<List<AdminShowtimeDto>>> GetUpcomingShowtimesAsync(CancellationToken ct);
    Task<Response<object?>> UpdateMovieAsync(int id, UpdateMovieDto dto, CancellationToken ct);
    Task<Response<object?>> DeleteShowtimeAsync(int id, CancellationToken ct);
    Task<Response<object?>> DeleteMovieAsync(int id, CancellationToken ct);
}
