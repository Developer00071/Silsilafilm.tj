using System.Net;
using Application.DTOs.Movies;
using Application.Filters;
using Application.Interfaces.Services;
using Application.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using WebApi.Extensions;

namespace WebApi.Controllers;

[ApiController]
[Route("api/movies")]
public class MoviesController(
    IMovieService service,
    IMovieImportService importService,
    IWatchService watchService,
    IVideoTokenService tokenService,
    IWebHostEnvironment environment) : ControllerBase
{
    private const string AdminRole = "Admin";

    [HttpGet]
    public async Task<IActionResult> GetAllAsync([FromQuery] MovieFilter filter, CancellationToken ct)
    {
        var result = await service.GetAllAsync(filter, ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpGet("new")]
    public async Task<IActionResult> GetNewAsync(CancellationToken ct)
    {
        var result = await service.GetNewAsync(ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetByIdAsync(int id, CancellationToken ct)
    {
        var result = await service.GetByIdAsync(id, ct);
        return StatusCode(result.StatusCode, result);
    }

    /// <summary>Temporary links for watching and downloading. Needs an active subscription.</summary>
    [Authorize]
    [HttpGet("{id:int}/watch")]
    public async Task<IActionResult> GetWatchLinkAsync(int id, CancellationToken ct)
    {
        var result = await watchService.GetLinkAsync(User.GetUserId(), id, ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpGet("{id:int}/download")]
    public async Task<IActionResult> DownloadAsync(int id, [FromQuery] string? token, CancellationToken ct)
    {
        var movie = await service.GetByIdAsync(id, ct);

        if (movie.Data?.VideoUrl is { Length: > 0 } videoUrl && !tokenService.IsValid(token, videoUrl))
            return StatusCode(StatusCodes.Status403Forbidden,
                Response<object>.Fail(HttpStatusCode.Forbidden, "Для скачивания нужна подписка"));

        // Only the file name is used, so files outside the videos folder cannot be downloaded.
        var fileName = Path.GetFileName(movie.Data?.VideoUrl);

        if (!string.IsNullOrEmpty(fileName))
        {
            var path = Path.Combine(environment.ContentRootPath, "wwwroot", "videos", fileName);

            if (System.IO.File.Exists(path))
                return PhysicalFile(path, "video/mp4", $"movie-{id}.mp4", enableRangeProcessing: true);
        }

        return NotFound(Response<object>.Fail(HttpStatusCode.NotFound, "Этот фильм нельзя скачать"));
    }

    /// <summary>Finds a movie that is not in the catalog yet. Takes a few seconds.</summary>
    [Authorize]
    [EnableRateLimiting(RateLimitExtensions.ExternalSearchPolicy)]
    [HttpPost("find")]
    public async Task<IActionResult> FindAsync(FindMoviesDto dto, CancellationToken ct)
    {
        var result = await importService.SearchAsync(dto.Title, ct);
        return StatusCode(result.StatusCode, result);
    }

    /// <summary>Loads movies from Kinopoisk. Takes about a second per movie.</summary>
    [Authorize(Roles = AdminRole)]
    [HttpPost("import")]
    public async Task<IActionResult> ImportAsync(ImportMoviesDto dto, CancellationToken ct)
    {
        var result = await importService.ImportAsync(dto.Count, ct);
        return StatusCode(result.StatusCode, result);
    }

    [Authorize(Roles = AdminRole)]
    [HttpPut("{id:int}/video")]
    public async Task<IActionResult> UpdateVideoAsync(int id, UpdateMovieVideoDto dto, CancellationToken ct)
    {
        var result = await service.UpdateVideoAsync(id, dto, ct);
        return StatusCode(result.StatusCode, result);
    }
}
