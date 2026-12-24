using Application.DTOs.Movies;

namespace Application.Interfaces.Services;

/// <summary>External source of movies. Throws HttpRequestException when the source does not answer.</summary>
public interface IMovieInfoClient
{
    Task<IReadOnlyList<MovieReferenceDto>> GetPremieresAsync(int year, int month, CancellationToken ct);
    Task<IReadOnlyList<MovieReferenceDto>> GetPopularAsync(int page, CancellationToken ct);
    Task<MovieInfoDto?> GetDetailsAsync(int externalId, CancellationToken ct);
    Task<IReadOnlyList<MovieReferenceDto>> SearchAsync(string title, CancellationToken ct);
    Task<int?> FindIdAsync(string title, int? year, CancellationToken ct);
}
