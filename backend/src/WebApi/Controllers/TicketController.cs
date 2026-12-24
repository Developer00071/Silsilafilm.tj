using Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SilsilaFilm.Application.DTOs.TicketDTOs;
using WebApi.Extensions;

namespace WebApi.Controllers;

[ApiController]
[Authorize]
[Route("api/tickets")]
public class TicketsController(ITicketService service) : ControllerBase
{
    [HttpGet("my")]
    public async Task<IActionResult> GetMyTicketsAsync(CancellationToken ct)
    {
        var userId = User.GetUserId();

        var result = await service.GetMyTicketsAsync(userId, ct);
        return StatusCode(result.StatusCode, result);
    }

    [HttpPost]
    public async Task<IActionResult> BuyAsync(
        [FromBody] BuyTicketsDto dto,
        CancellationToken ct)
    {
        var userId = User.GetUserId();

        var result = await service.BuyAsync(userId, dto, ct);
        return StatusCode(result.StatusCode, result);
    }
}