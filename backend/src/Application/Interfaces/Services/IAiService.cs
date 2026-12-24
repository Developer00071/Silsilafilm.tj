using Application.DTOs.AI;

namespace Application.Interfaces.Services;

public interface IAiService
{
   Task<IReadOnlyList<RecommendationDto>> RecommendAsync(
        int userId,
        RecommendRequestDto request,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<MediaSearchResultDto>> SearchByMediaAsync(
        int userId,
        MediaFile file,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<MediaSearchResultDto>> SearchByVideoAsync(
        int userId,
        MediaFile file,
        CancellationToken cancellationToken);
}