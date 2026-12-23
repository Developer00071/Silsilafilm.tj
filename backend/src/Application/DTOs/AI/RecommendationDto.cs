using Application.DTOs.Movies;

namespace Application.DTOs.AI;

public class RecommendationDto
{
    public MovieCardDto Movie { get; set; } = null!;
    public string Reason { get; set; } = string.Empty;
}
