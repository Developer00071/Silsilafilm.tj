using Application.DTOs.Library;
using Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WebApi.Extensions;

namespace WebApi.Controllers;

[ApiController]
[Authorize]
[Route("api/watch-progress")]
public class WatchProgressController(ILibraryService service) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAllAsync(CancellationToken ct)
    {
        var result = await service.GetWatchedAsync(User.GetUserId(), ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpGet("{movieId:int}")]
    public async Task<IActionResult> GetAsync(int movieId, CancellationToken ct)
    {
        var result = await service.GetProgressAsync(User.GetUserId(), movieId, ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpPut("{movieId:int}")]
    public async Task<IActionResult> SaveAsync(int movieId, SaveProgressDto dto, CancellationToken ct)
    {
        var result = await service.SaveProgressAsync(User.GetUserId(), movieId, dto, ct);
        return StatusCode(result.StatusCode, result);
    }
}
