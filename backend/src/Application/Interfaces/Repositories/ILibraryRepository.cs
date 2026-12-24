using Application.DTOs.Library;
using Application.DTOs.Movies;

namespace Application.Interfaces.Repositories;

public interface ILibraryRepository
{
    Task<bool> MovieExistsAsync(int movieId, CancellationToken ct);
    Task<List<MovieCardDto>> GetFavoritesAsync(int userId, CancellationToken ct);
    Task AddFavoriteAsync(int userId, int movieId, CancellationToken ct);
    Task RemoveFavoriteAsync(int userId, int movieId, CancellationToken ct);
    Task<List<GetWatchedMovieDto>> GetWatchedAsync(int userId, CancellationToken ct);
    Task<GetProgressDto?> GetProgressAsync(int userId, int movieId, CancellationToken ct);
    Task SaveProgressAsync(int userId, int movieId, SaveProgressDto dto, CancellationToken ct);
}
