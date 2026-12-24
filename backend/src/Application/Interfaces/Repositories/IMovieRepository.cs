using Application.DTOs.Movies;
using Application.Filters;

namespace Application.Interfaces.Repositories;

public interface IMovieRepository
{
    Task<(List<MovieCardDto> Movies, int TotalRecords)> GetAllAsync(MovieFilter filter, CancellationToken ct);
    Task<MovieDetailsDto?> GetByIdAsync(int id, CancellationToken ct);
    Task<List<MovieCardDto>> GetNewAsync(int count, CancellationToken ct);
    Task<MovieCardDto?> GetCardByExternalIdAsync(int externalId, CancellationToken ct);
    Task<HashSet<int>> GetExternalIdsAsync(CancellationToken ct);

    /// <summary>Movies without a trailer that were never updated.</summary>
    Task<List<int>> GetIncompleteExternalIdsAsync(CancellationToken ct);

    /// <summary>Returns false when the movie is already in the catalog.</summary>
    Task<bool> TryAddFromExternalAsync(MovieInfoDto info, CancellationToken ct);
    Task<bool> UpdateFromExternalAsync(MovieInfoDto info, CancellationToken ct);
    Task<bool> UpdateVideoAsync(int id, string videoUrl, CancellationToken ct);
}
