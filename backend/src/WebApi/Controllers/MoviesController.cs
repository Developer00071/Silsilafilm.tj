using Application.Filters;
using Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace WebApi.Controllers;

[ApiController]
[AllowAnonymous]
[Route("api/movies")]
public class MoviesController(IMovieService service) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAllAsync([FromQuery] MovieFilter filter, CancellationToken ct)
    {
        var result = await service.GetAllAsync(filter, ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetByIdAsync(int id, CancellationToken ct)
    {
        var result = await service.GetByIdAsync(id, ct);
        return StatusCode(result.StatusCode, result);
    }
}
