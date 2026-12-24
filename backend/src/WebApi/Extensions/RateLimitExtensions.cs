using System.Security.Claims;
using System.Threading.RateLimiting;

namespace WebApi.Extensions;

public static class RateLimitExtensions
{
    /// <summary>For actions that spend the daily quota of an external source.</summary>
    public const string ExternalSearchPolicy = "ExternalSearch";

    private const int SearchesPerMinute = 6;

    public static IServiceCollection AddRequestLimits(this IServiceCollection services) =>
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            options.AddPolicy(ExternalSearchPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty,
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = SearchesPerMinute,
                    Window = TimeSpan.FromMinutes(1)
                }));
        });
}
