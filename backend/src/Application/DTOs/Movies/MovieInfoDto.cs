namespace Application.DTOs.Movies;

/// <summary>Movie data from an external source.</summary>
public record MovieInfoDto
{
    public required int ExternalId { get; init; }
    public required string Title { get; init; }
    public string OriginalTitle { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public string? PosterUrl { get; init; }
    public string? BackdropUrl { get; init; }
    public string? TrailerUrl { get; init; }
    public int? ReleaseYear { get; init; }
    public DateOnly? PremiereDate { get; init; }
    public int? DurationMinutes { get; init; }
    public decimal Rating { get; init; }
    public IReadOnlyList<string> Genres { get; init; } = [];
}
