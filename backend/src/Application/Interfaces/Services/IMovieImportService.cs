using Application.DTOs.Movies;
using Application.Responses;

namespace Application.Interfaces.Services;

public interface IMovieImportService
{
    Task<Response<ImportResultDto>> ImportAsync(int count, CancellationToken ct);

    /// <summary>Searches the external source by a part of the title and adds the found movies to the catalog.</summary>
    Task<Response<List<MovieCardDto>>> SearchAsync(string title, CancellationToken ct);

    /// <summary>Looks for a movie in the catalog, then in the external source. Returns null when nothing is found.</summary>
    Task<MovieCardDto?> FindOrImportAsync(string title, int? year, CancellationToken ct);
}
