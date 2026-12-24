using Application.DTOs.Movies;
using Application.Responses;

namespace Application.Interfaces.Services;

public interface IMovieImportService
{
    Task<Response<ImportResultDto>> ImportAsync(int count, CancellationToken ct);

    /// <summary>Looks for a movie in the catalog, then in the external source. Returns null when nothing is found.</summary>
    Task<MovieCardDto?> FindOrImportAsync(string title, int? year, CancellationToken ct);
}
