using Application.Interfaces.Services;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Options;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SilsilaFilm.Domain.Entities;

namespace Infrastructure.Data.Seed;

/// <summary>Adds the admin and test movies. Safe to run on every start: existing data is not changed.</summary>
public class DataSeeder(
    DataContext context,
    IPasswordHasher passwordHasher,
    IOptions<AdminOptions> adminOptions,
    ILogger<DataSeeder> logger)
{
    private const int ShowtimeDays = 3;
    private const decimal TicketPrice = 40;

    // Hours in UTC: 10:00, 13:00, 16:00, 19:00 and 21:30 in Dushanbe.
    private static readonly double[] ShowtimeHours = [5, 8, 11, 14, 16.5];

    private const string PosterUrlFormat = "https://kinopoiskapiunofficial.tech/images/posters/kp/{0}.jpg";

    public async Task SeedAsync(CancellationToken cancellationToken = default)
    {
        await SeedAdminAsync(cancellationToken);
        await SeedMoviesAsync(cancellationToken);
        await SeedShowtimesAsync(cancellationToken);
    }

    private async Task SeedAdminAsync(CancellationToken cancellationToken)
    {
        var admin = adminOptions.Value;

        if (string.IsNullOrWhiteSpace(admin.Email) || string.IsNullOrWhiteSpace(admin.Password))
        {
            logger.LogWarning("Admin was not created: set Admin:Email and Admin:Password in User Secrets.");
            return;
        }

        var email = admin.Email.Trim().ToLowerInvariant();

        if (await context.Users.AnyAsync(u => u.Email == email, cancellationToken))
            return;

        context.Users.Add(new User
        {
            FullName = "Administrator",
            Email = email,
            PasswordHash = passwordHasher.Hash(admin.Password),
            Role = UserRole.Admin
        });

        await context.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Admin {Email} was created.", email);
    }

    private async Task SeedMoviesAsync(CancellationToken cancellationToken)
    {
        if (await context.Movies.AnyAsync(cancellationToken))
            return;

        var genres = await context.Genres.ToDictionaryAsync(g => g.Name, cancellationToken);

        foreach (var name in MovieSeedData.Movies.SelectMany(m => m.Genres).Distinct())
        {
            if (genres.ContainsKey(name))
                continue;

            var genre = new Genre { Name = name };
            context.Genres.Add(genre);
            genres.Add(name, genre);
        }

        // Genres are saved first because MovieGenre needs their ids.
        await context.SaveChangesAsync(cancellationToken);

        context.Movies.AddRange(MovieSeedData.Movies.Select(seed => new Movie
        {
            ExternalId = seed.ExternalId,
            Title = seed.Title,
            OriginalTitle = seed.OriginalTitle,
            Description = seed.Description,
            ReleaseYear = seed.ReleaseYear,
            DurationMinutes = seed.DurationMinutes,
            Rating = seed.Rating,
            PosterUrl = seed.ExternalId is null ? null : string.Format(PosterUrlFormat, seed.ExternalId),
            TrailerUrl = seed.TrailerUrl,
            VideoUrl = seed.VideoUrl,
            MovieGenres = seed.Genres.Select(name => new MovieGenre { GenreId = genres[name].Id }).ToList()
        }));

        await context.SaveChangesAsync(cancellationToken);
        logger.LogInformation("{Count} test movies were added.", MovieSeedData.Movies.Length);
    }

    /// <summary>Adds a hall and showtimes for the next days when there are no upcoming showtimes.</summary>
    private async Task SeedShowtimesAsync(CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;

        if (await context.Showtimes.AnyAsync(s => s.StartsAt > now, cancellationToken))
            return;

        var hall = await context.Halls.OrderBy(h => h.Id).FirstOrDefaultAsync(cancellationToken);

        if (hall is null)
        {
            hall = new Hall { Name = "Зал 1", Rows = 8, SeatsPerRow = 10 };
            context.Halls.Add(hall);
        }

        var movieIds = await context.Movies.OrderBy(m => m.Id).Select(m => m.Id).ToListAsync(cancellationToken);

        if (movieIds.Count == 0)
            return;

        var starts = Enumerable.Range(0, ShowtimeDays)
            .SelectMany(day => ShowtimeHours.Select(hour => now.Date.AddDays(day).AddHours(hour)))
            .Where(start => start > now)
            .ToList();

        context.Showtimes.AddRange(starts.Select((start, index) => new Showtime
        {
            MovieId = movieIds[index % movieIds.Count],
            Hall = hall,
            StartsAt = start,
            Price = TicketPrice
        }));

        await context.SaveChangesAsync(cancellationToken);
        logger.LogInformation("{Count} test showtimes were added.", starts.Count);
    }
}
