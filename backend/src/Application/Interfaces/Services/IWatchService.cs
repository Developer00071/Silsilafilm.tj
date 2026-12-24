using Application.DTOs.Movies;
using Application.Responses;

namespace Application.Interfaces.Services;

public interface IWatchService
{
    /// <summary>Gives temporary links to the video when the user has an active subscription.</summary>
    Task<Response<WatchLinkDto>> GetLinkAsync(int userId, int movieId, CancellationToken ct);
}
