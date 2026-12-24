using Application.DTOs.Movies;

namespace Application.DTOs.Library;

public class GetWatchedMovieDto
{
    public MovieCardDto Movie { get; init; } = null!;
    public int PositionSeconds { get; init; }
    public int DurationSeconds { get; init; }
}
