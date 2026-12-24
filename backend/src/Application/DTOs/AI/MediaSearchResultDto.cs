using Application.DTOs.Movies;

namespace Application.DTOs.AI;

public class MediaSearchResultDto
{
    public string Title { get; set; } = string.Empty;

    public int? Year { get; set; }

    public double Confidence { get; set; }

    public MovieCardDto? Movie { get; set; }
}