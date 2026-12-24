using System.Net;
using Application.DTOs.Movies;
using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Application.Responses;

namespace Application.Services;

public class WatchService(
    IMovieRepository movieRepository,
    ISubscriptionRepository subscriptionRepository,
    IVideoTokenService tokenService) : IWatchService
{
    public async Task<Response<WatchLinkDto>> GetLinkAsync(int userId, int movieId, CancellationToken ct)
    {
        var movie = await movieRepository.GetByIdAsync(movieId, ct);

        if (string.IsNullOrEmpty(movie?.VideoUrl))
            return Response<WatchLinkDto>.Fail(HttpStatusCode.NotFound, "Этот фильм нельзя смотреть онлайн");

        if (await subscriptionRepository.GetActiveAsync(userId, ct) is null)
            return Response<WatchLinkDto>.Fail(HttpStatusCode.Forbidden, "Для просмотра нужна подписка");

        var token = tokenService.CreateToken(movie.VideoUrl);

        return Response<WatchLinkDto>.Success(new WatchLinkDto(
            $"{movie.VideoUrl}?token={token}",
            $"/api/movies/{movieId}/download?token={token}"));
    }
}
