using Application.DTOs.Library;
using Application.DTOs.Movies;
using Application.Interfaces.Repositories;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Repositories;

public class LibraryRepository(DataContext context) : ILibraryRepository
{
    public Task<bool> MovieExistsAsync(int movieId, CancellationToken ct) =>
        context.Movies.AnyAsync(m => m.Id == movieId, ct);

    public Task<List<MovieCardDto>> GetFavoritesAsync(int userId, CancellationToken ct) =>
        context.Favorites.AsNoTracking()
            .Where(f => f.UserId == userId)
            .OrderByDescending(f => f.CreatedAt)
            .Select(f => f.Movie)
            .Select(MovieProjections.ToCard)
            .ToListAsync(ct);

    public Task AddFavoriteAsync(int userId, int movieId, CancellationToken ct) =>
        context.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO "Favorites" ("UserId", "MovieId", "CreatedAt")
            VALUES ({userId}, {movieId}, {DateTime.UtcNow})
            ON CONFLICT DO NOTHING
            """, ct);

    public Task RemoveFavoriteAsync(int userId, int movieId, CancellationToken ct) =>
        context.Favorites
            .Where(f => f.UserId == userId && f.MovieId == movieId)
            .ExecuteDeleteAsync(ct);

    public async Task<List<GetWatchedMovieDto>> GetWatchedAsync(int userId, CancellationToken ct)
    {
        var watched = await context.WatchProgress.AsNoTracking()
            .Where(p => p.UserId == userId)
            .OrderByDescending(p => p.UpdatedAt)
            .Select(p => new { p.MovieId, p.PositionSeconds, p.DurationSeconds })
            .ToListAsync(ct);

        var ids = watched.Select(p => p.MovieId).ToList();
        var cards = await context.Movies.AsNoTracking()
            .Where(m => ids.Contains(m.Id))
            .Select(MovieProjections.ToCard)
            .ToDictionaryAsync(m => m.Id, ct);

        return watched.Select(p => new GetWatchedMovieDto
        {
            Movie = cards[p.MovieId],
            PositionSeconds = p.PositionSeconds,
            DurationSeconds = p.DurationSeconds
        }).ToList();
    }

    public Task<GetProgressDto?> GetProgressAsync(int userId, int movieId, CancellationToken ct) =>
        context.WatchProgress.AsNoTracking()
            .Where(p => p.UserId == userId && p.MovieId == movieId)
            .Select(p => new GetProgressDto(p.PositionSeconds, p.DurationSeconds))
            .FirstOrDefaultAsync(ct);

    // One statement instead of read and write: the player saves often, and two tabs must not collide.
    public Task SaveProgressAsync(int userId, int movieId, SaveProgressDto dto, CancellationToken ct) =>
        context.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO "WatchProgress" ("UserId", "MovieId", "PositionSeconds", "DurationSeconds", "UpdatedAt")
            VALUES ({userId}, {movieId}, {dto.PositionSeconds}, {dto.DurationSeconds}, {DateTime.UtcNow})
            ON CONFLICT ("UserId", "MovieId") DO UPDATE SET
                "PositionSeconds" = EXCLUDED."PositionSeconds",
                "DurationSeconds" = EXCLUDED."DurationSeconds",
                "UpdatedAt" = EXCLUDED."UpdatedAt"
            """, ct);
}
