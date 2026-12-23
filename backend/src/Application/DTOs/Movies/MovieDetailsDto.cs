namespace Application.DTOs.Movies;

public class MovieDetailsDto : MovieCardDto
{
    public string OriginalTitle { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public string? BackdropUrl { get; init; }
    public int? DurationMinutes { get; init; }
    public string? TrailerUrl { get; init; }
    public string? VideoUrl { get; init; }
}
