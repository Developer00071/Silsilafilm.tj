using Application.DTOs.Subscriptions;
using Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WebApi.Extensions;

namespace WebApi.Controllers;

[ApiController]
[Route("api/subscriptions")]
public class SubscriptionsController(ISubscriptionService service) : ControllerBase
{
    [HttpGet("plans")]
    public IActionResult GetPlans()
    {
        var result = service.GetPlans();
        return StatusCode(result.StatusCode, result);
    }

    [Authorize]
    [HttpGet("my")]
    public async Task<IActionResult> GetMyAsync(CancellationToken ct)
    {
        var result = await service.GetMyAsync(User.GetUserId(), ct);
        return StatusCode(result.StatusCode, result);
    }

    [Authorize]
    [HttpPost]
    public async Task<IActionResult> CreateAsync(CreateSubscriptionDto dto, CancellationToken ct)
    {
        var result = await service.CreateAsync(User.GetUserId(), dto, ct);
        return StatusCode(result.StatusCode, result);
    }
}
