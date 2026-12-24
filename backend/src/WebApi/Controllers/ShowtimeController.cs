using Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SilsilaFilm.Application.DTOs.TicketDTOs;

namespace WebApi.Controllers;

[ApiController]
[Authorize]
[Route("api/showtimes")]
public class ShowtimesController(IShowtimeService service) : ControllerBase
{
    [AllowAnonymous]
    [HttpGet]
    public async Task<IActionResult> GetUpcomingAsync(
        [FromQuery] int? movieId,
        [FromQuery] DateTime? date,
        CancellationToken ct)
    {
        var result = await service.GetUpcomingAsync(movieId, date, ct);
        return StatusCode(result.StatusCode, result);
    }

    [AllowAnonymous]
    [HttpGet("{id:int}/seats")]
    public async Task<IActionResult> GetSeatsAsync(int id, CancellationToken ct)
    {
        var result = await service.GetSeatsAsync(id, ct);
        return StatusCode(result.StatusCode, result);
    }

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<IActionResult> CreateAsync(
        [FromBody] CreateShowtimeDto dto,
        CancellationToken ct)
    {
        var result = await service.CreateAsync(dto, ct);
        return StatusCode(result.StatusCode, result);
    }
}