using System.Net;
using Application.DTOs.Movies;
using Application.Filters;
using Application.Interfaces.Services;
using Application.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace WebApi.Controllers;

[ApiController]
[Route("api/movies")]
public class MoviesController(
    IMovieService service,
    IMovieImportService importService,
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

    [HttpGet("{id:int}/download")]
    public async Task<IActionResult> DownloadAsync(int id, CancellationToken ct)
    {
        var movie = await service.GetByIdAsync(id, ct);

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
