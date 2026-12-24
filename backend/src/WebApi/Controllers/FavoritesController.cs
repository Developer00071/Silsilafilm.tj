using Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WebApi.Extensions;

namespace WebApi.Controllers;

[ApiController]
[Authorize]
[Route("api/favorites")]
public class FavoritesController(ILibraryService service) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAllAsync(CancellationToken ct)
    {
        var result = await service.GetFavoritesAsync(User.GetUserId(), ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpPost("{movieId:int}")]
    public async Task<IActionResult> AddAsync(int movieId, CancellationToken ct)
    {
        var result = await service.AddFavoriteAsync(User.GetUserId(), movieId, ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpDelete("{movieId:int}")]
    public async Task<IActionResult> RemoveAsync(int movieId, CancellationToken ct)
    {
        var result = await service.RemoveFavoriteAsync(User.GetUserId(), movieId, ct);
        return StatusCode(result.StatusCode, result);
    }
}
