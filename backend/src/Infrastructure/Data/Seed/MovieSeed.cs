namespace Infrastructure.Data.Seed;

internal record MovieSeed(
    string Title,
    string OriginalTitle,
    int ReleaseYear,
    int DurationMinutes,
    decimal Rating,
    string Description,
    string[] Genres,
    int? ExternalId = null,
    string? TrailerUrl = null,
    string? VideoUrl = null);
