using System.Net;
using Application.DTOs.Library;
using Application.DTOs.Movies;
using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Application.Responses;

namespace Application.Services;

public class LibraryService(ILibraryRepository repository) : ILibraryService
{
    private const string MovieNotFound = "Фильм не найден";

    public async Task<Response<List<MovieCardDto>>> GetFavoritesAsync(int userId, CancellationToken ct) =>
        Response<List<MovieCardDto>>.Success(await repository.GetFavoritesAsync(userId, ct));

    public async Task<Response<object?>> AddFavoriteAsync(int userId, int movieId, CancellationToken ct)
    {
        if (!await repository.MovieExistsAsync(movieId, ct))
            return Response<object?>.Fail(HttpStatusCode.NotFound, MovieNotFound);

        await repository.AddFavoriteAsync(userId, movieId, ct);
        return Response<object?>.Success(null, "Фильм добавлен в избранное");
    }

    public async Task<Response<object?>> RemoveFavoriteAsync(int userId, int movieId, CancellationToken ct)
    {
        await repository.RemoveFavoriteAsync(userId, movieId, ct);
        return Response<object?>.Success(null, "Фильм убран из избранного");
    }

    public async Task<Response<List<GetWatchedMovieDto>>> GetWatchedAsync(int userId, CancellationToken ct) =>
        Response<List<GetWatchedMovieDto>>.Success(await repository.GetWatchedAsync(userId, ct));

    public async Task<Response<GetProgressDto>> GetProgressAsync(int userId, int movieId, CancellationToken ct) =>
        Response<GetProgressDto>.Success(
            await repository.GetProgressAsync(userId, movieId, ct) ?? new GetProgressDto(0, 0));

    public async Task<Response<object?>> SaveProgressAsync(int userId, int movieId, SaveProgressDto dto, CancellationToken ct)
    {
        if (!await repository.MovieExistsAsync(movieId, ct))
            return Response<object?>.Fail(HttpStatusCode.NotFound, MovieNotFound);

        await repository.SaveProgressAsync(userId, movieId, dto, ct);
        return Response<object?>.Success(null, "Прогресс сохранён");
    }
}
