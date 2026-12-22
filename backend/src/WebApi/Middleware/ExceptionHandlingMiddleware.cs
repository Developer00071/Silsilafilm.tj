using System.Net;
using Application.Responses;

namespace WebApi.Middleware;

public class ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
{
    private const string ErrorMessage = "Внутренняя ошибка сервера";

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            logger.LogInformation("Request was cancelled by the client: {Path}", context.Request.Path);
        }
        catch (Exception ex) when (!context.Response.HasStarted)
        {
            // Details go only to the log: the client must not see internals.
            logger.LogError(ex, "Unhandled exception: {Method} {Path}", context.Request.Method, context.Request.Path);

            var response = Response<object>.Fail(HttpStatusCode.InternalServerError, ErrorMessage);
            context.Response.StatusCode = response.StatusCode;
            await context.Response.WriteAsJsonAsync(response);
        }
    }
}
