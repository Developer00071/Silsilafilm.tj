using Application.DTOs.Admin;
using Application.Filters;
using Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WebApi.Extensions;

namespace WebApi.Controllers;

[ApiController]
[Authorize(Roles = "Admin")]
[Route("api/admin")]
public class AdminController(IAdminService service) : ControllerBase
{
    [HttpGet("stats")]
    public async Task<IActionResult> GetStatsAsync(CancellationToken ct)
    {
        var result = await service.GetStatsAsync(ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpGet("users")]
    public async Task<IActionResult> GetUsersAsync([FromQuery] UserFilter filter, CancellationToken ct)
    {
        var result = await service.GetUsersAsync(filter, ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpPut("users/{id:int}/role")]
    public async Task<IActionResult> UpdateRoleAsync(int id, UpdateUserRoleDto dto, CancellationToken ct)
    {
        var result = await service.UpdateRoleAsync(User.GetUserId(), id, dto, ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpGet("showtimes")]
    public async Task<IActionResult> GetShowtimesAsync(CancellationToken ct)
    {
        var result = await service.GetUpcomingShowtimesAsync(ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpDelete("showtimes/{id:int}")]
    public async Task<IActionResult> DeleteShowtimeAsync(int id, CancellationToken ct)
    {
        var result = await service.DeleteShowtimeAsync(id, ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpPut("movies/{id:int}")]
    public async Task<IActionResult> UpdateMovieAsync(int id, UpdateMovieDto dto, CancellationToken ct)
    {
        var result = await service.UpdateMovieAsync(id, dto, ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpDelete("movies/{id:int}")]
    public async Task<IActionResult> DeleteMovieAsync(int id, CancellationToken ct)
    {
        var result = await service.DeleteMovieAsync(id, ct);
        return StatusCode(result.StatusCode, result);
    }
}
