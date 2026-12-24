using System.Net;
using Application.Interfaces.Services;
using Application.Responses;

namespace WebApi.Middleware;

/// <summary>Static files know nothing about users, so without this check anyone could open a video by its address.</summary>
public class VideoAccessMiddleware(RequestDelegate next, IVideoTokenService tokenService)
{
    // The extension is checked, not the folder: "//videos/a.mp4" is another path but the same file.
    private const string VideoExtension = ".mp4";

    public async Task InvokeAsync(HttpContext context)
    {
        var path = context.Request.Path.Value ?? string.Empty;

        if (path.EndsWith(VideoExtension, StringComparison.OrdinalIgnoreCase)
            && !tokenService.IsValid(context.Request.Query["token"], path))
        {
            var response = Response<object>.Fail(HttpStatusCode.Forbidden, "Для просмотра нужна подписка");
            context.Response.StatusCode = response.StatusCode;
            await context.Response.WriteAsJsonAsync(response);
            return;
        }

        await next(context);
    }
}
