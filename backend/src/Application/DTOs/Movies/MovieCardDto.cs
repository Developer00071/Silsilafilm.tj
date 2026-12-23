namespace Application.DTOs.Movies;

public class MovieCardDto
{
    public int Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string? PosterUrl { get; init; }
    public int? ReleaseYear { get; init; }
    public decimal Rating { get; init; }
    public bool IsOnline { get; init; }
    public List<string> Genres { get; init; } = [];
}
