using Application.Interfaces.Services;
using Domain.Entities;
using Domain.Enums;
using Infrastructure.Options;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Infrastructure.Data.Seed;

/// <summary>Adds the admin and test movies. Safe to run on every start: existing data is not changed.</summary>
public class DataSeeder(
    DataContext context,
    IPasswordHasher passwordHasher,
    IOptions<AdminOptions> adminOptions,
    ILogger<DataSeeder> logger)
{
    private const string PosterUrlFormat = "https://kinopoiskapiunofficial.tech/images/posters/kp/{0}.jpg";

    public async Task SeedAsync(CancellationToken cancellationToken = default)
    {
        await SeedAdminAsync(cancellationToken);
        await SeedMoviesAsync(cancellationToken);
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
}
