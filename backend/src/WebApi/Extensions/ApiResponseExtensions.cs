using System.Net;
using Application.Responses;
using Microsoft.AspNetCore.Mvc;

namespace WebApi.Extensions;

/// <summary>Makes every error look like Response&lt;T&gt;, so the frontend handles one format.</summary>
public static class ApiResponseExtensions
{
    public static IServiceCollection AddApiControllers(this IServiceCollection services)
    {
        services.AddControllers().ConfigureApiBehaviorOptions(options =>
            options.InvalidModelStateResponseFactory = context =>
            {
                var errors = context.ModelState.Values
                    .SelectMany(value => value.Errors)
                    .Select(error => string.IsNullOrEmpty(error.ErrorMessage) ? "Неверные данные" : error.ErrorMessage);

                return new BadRequestObjectResult(
                    Response<object>.Fail(HttpStatusCode.BadRequest, string.Join("; ", errors)));
            });

        return services;
    }

    public static IApplicationBuilder UseApiStatusCodes(this IApplicationBuilder app) =>
        app.UseStatusCodePages(async context =>
        {
            var response = context.HttpContext.Response;
            var statusCode = (HttpStatusCode)response.StatusCode;

            var message = statusCode switch
            {
                HttpStatusCode.Unauthorized => "Нужно войти в аккаунт",
                HttpStatusCode.Forbidden => "Недостаточно прав",
                HttpStatusCode.NotFound => "Не найдено",
                HttpStatusCode.TooManyRequests => "Слишком много запросов. Подождите минуту",
                _ => "Ошибка запроса"
            };

            await response.WriteAsJsonAsync(Response<object>.Fail(statusCode, message));
        });
}
