using Application.DTOs.Admin;
using Application.Filters;
using Application.Interfaces.Repositories;
using Domain.Enums;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Infrastructure.Repositories;

public class AdminRepository(DataContext context) : IAdminRepository
{
    public async Task<AdminStatsDto> GetStatsAsync(CancellationToken ct)
    {
        var now = DateTime.UtcNow;

        return new AdminStatsDto
        {
            Users = await context.Users.CountAsync(ct),
            Movies = await context.Movies.CountAsync(ct),
            OnlineMovies = await context.Movies.CountAsync(m => !string.IsNullOrEmpty(m.VideoUrl), ct),
            ActiveSubscriptions = await context.Subscriptions.CountAsync(s => s.StartsAt <= now && s.EndsAt > now, ct),
            UpcomingShowtimes = await context.Showtimes.CountAsync(s => s.StartsAt > now, ct),
            TicketsSold = await context.Tickets.CountAsync(ct),
            TicketRevenue = await context.Tickets.SumAsync(t => t.Price, ct),
            SubscriptionRevenue = await context.Subscriptions.SumAsync(s => s.Price, ct)
        };
    }

    public async Task<(List<AdminUserDto> Users, int TotalRecords)> GetUsersAsync(UserFilter filter, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var query = context.Users.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var pattern = $"%{filter.Search.Trim()}%";
            query = query.Where(u => EF.Functions.ILike(u.FullName, pattern) || EF.Functions.ILike(u.Email, pattern));
        }

        var totalRecords = await query.CountAsync(ct);
        var users = await query.OrderByDescending(u => u.Id)
            .Skip((filter.PageNumber - 1) * filter.PageSize)
            .Take(filter.PageSize)
            .Select(u => new AdminUserDto
            {
                Id = u.Id,
                FullName = u.FullName,
                Email = u.Email,
                IsAdmin = u.Role == UserRole.Admin,
                HasSubscription = context.Subscriptions.Any(s => s.UserId == u.Id && s.StartsAt <= now && s.EndsAt > now),
                TicketsCount = context.Tickets.Count(t => t.UserId == u.Id),
                CreatedAt = u.CreatedAt
            })
            .ToListAsync(ct);

        return (users, totalRecords);
    }

    public async Task<bool> UpdateRoleAsync(int userId, bool isAdmin, CancellationToken ct)
    {
        var user = await context.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);

        if (user is null)
            return false;

        user.Role = isAdmin ? UserRole.Admin : UserRole.User;
        await context.SaveChangesAsync(ct);
        return true;
    }

    public Task<List<AdminShowtimeDto>> GetUpcomingShowtimesAsync(CancellationToken ct) =>
        context.Showtimes.AsNoTracking()
            .Where(s => s.StartsAt > DateTime.UtcNow)
            .OrderBy(s => s.StartsAt)
            .Select(s => new AdminShowtimeDto
            {
                Id = s.Id,
                MovieTitle = s.Movie.Title,
                HallName = s.Hall.Name,
                StartsAt = s.StartsAt,
                Price = s.Price,
                SoldSeats = s.Tickets.Count,
                TotalSeats = s.Hall.Rows * s.Hall.SeatsPerRow
            })
            .ToListAsync(ct);

    public async Task<bool> UpdateMovieAsync(int id, UpdateMovieDto dto, CancellationToken ct)
    {
        var movie = await context.Movies.FirstOrDefaultAsync(m => m.Id == id, ct);

        if (movie is null)
            return false;

        movie.Title = dto.Title;
        movie.Description = dto.Description ?? string.Empty;
        movie.TrailerUrl = dto.TrailerUrl;
        movie.VideoUrl = dto.VideoUrl;
        await context.SaveChangesAsync(ct);
        return true;
    }

    public Task<DeleteOutcome> DeleteShowtimeAsync(int id, CancellationToken ct) =>
        DeleteAsync(() => context.Showtimes.Where(s => s.Id == id).ExecuteDeleteAsync(ct));

    public Task<DeleteOutcome> DeleteMovieAsync(int id, CancellationToken ct) =>
        DeleteAsync(async () =>
        {
            // Without a commit the showtimes are restored when the movie cannot be deleted.
            await using var transaction = await context.Database.BeginTransactionAsync(ct);
            await context.Showtimes.Where(s => s.MovieId == id).ExecuteDeleteAsync(ct);
            var deleted = await context.Movies.Where(m => m.Id == id).ExecuteDeleteAsync(ct);
            await transaction.CommitAsync(ct);
            return deleted;
        });

    /// <summary>The foreign key of a ticket decides, so a ticket bought at the same moment is not lost.</summary>
    private static async Task<DeleteOutcome> DeleteAsync(Func<Task<int>> delete)
    {
        try
        {
            return await delete() > 0 ? DeleteOutcome.Deleted : DeleteOutcome.NotFound;
        }
        catch (PostgresException ex) when (ex.SqlState is PostgresErrorCodes.ForeignKeyViolation
                                               or PostgresErrorCodes.RestrictViolation)
        {
            return DeleteOutcome.HasTickets;
        }
    }
}
