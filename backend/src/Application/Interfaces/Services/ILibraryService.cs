using Application.DTOs.Library;
using Application.DTOs.Movies;
using Application.Responses;

namespace Application.Interfaces.Services;

public interface ILibraryService
{
    Task<Response<List<MovieCardDto>>> GetFavoritesAsync(int userId, CancellationToken ct);
    Task<Response<object?>> AddFavoriteAsync(int userId, int movieId, CancellationToken ct);
    Task<Response<object?>> RemoveFavoriteAsync(int userId, int movieId, CancellationToken ct);
    Task<Response<List<GetWatchedMovieDto>>> GetWatchedAsync(int userId, CancellationToken ct);
    Task<Response<GetProgressDto>> GetProgressAsync(int userId, int movieId, CancellationToken ct);
    Task<Response<object?>> SaveProgressAsync(int userId, int movieId, SaveProgressDto dto, CancellationToken ct);
}
