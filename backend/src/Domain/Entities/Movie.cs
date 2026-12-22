using Domain.Common;

namespace Domain.Entities;

public class Movie : BaseEntity
{
    public int? ExternalId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string OriginalTitle { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? PosterUrl { get; set; }
    public string? BackdropUrl { get; set; }
    public string? TrailerUrl { get; set; }
    public string? VideoUrl { get; set; }
    public int? ReleaseYear { get; set; }
    public DateOnly? PremiereDate { get; set; }
    public int? DurationMinutes { get; set; }
    public decimal Rating { get; set; }
    public List<MovieGenre> MovieGenres { get; set; } = [];
}
