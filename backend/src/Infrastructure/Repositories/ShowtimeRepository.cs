using Application.Interfaces.Repositories;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SilsilaFilm.Domain.Entities;

namespace Infrastructure.Repositories;

public class ShowtimeRepository(DataContext context) : IShowtimeRepository
{
    // The user chooses a date in Dushanbe time, but the database stores UTC.
    private static readonly TimeSpan CinemaUtcOffset = TimeSpan.FromHours(5);

    public Task<Showtime?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken)
    {
        return context.Showtimes
            .Include(s => s.Hall)
            .Include(s => s.Movie)
            .FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<Showtime>> GetUpcomingAsync(
        int? movieId,
        DateTime? date,
        CancellationToken cancellationToken)
    {
        IQueryable<Showtime> query = context.Showtimes
            .AsNoTracking()
            .Include(s => s.Hall)
            .Include(s => s.Movie)
            .Where(s => s.StartsAt > DateTime.UtcNow);

        if (movieId.HasValue)
        {
            query = query.Where(s => s.MovieId == movieId.Value);
        }

        if (date.HasValue)
        {
            DateTime localDay = DateTime.SpecifyKind(
                date.Value.Date, DateTimeKind.Unspecified);
            DateTime start = new DateTimeOffset(
                localDay, CinemaUtcOffset).UtcDateTime;
            DateTime end = start.AddDays(1);

            query = query.Where(s =>
                s.StartsAt >= start && s.StartsAt < end);
        }

        return await query
            .OrderBy(s => s.StartsAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<bool> TryAddAsync(
        Showtime showtime,
        CancellationToken cancellationToken)
    {
        context.Showtimes.Add(showtime);

        await context.SaveChangesAsync(cancellationToken);

        return true;
    }
    public Task<bool> MovieExistsAsync(
    int movieId,
    CancellationToken cancellationToken)
{
    return context.Movies.AnyAsync(
        movie => movie.Id == movieId,
        cancellationToken);
}

}