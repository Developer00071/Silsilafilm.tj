
using System.Net;
using System.Security.Claims;
using Application.DTOs.AI;
using Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace WebApi.Controllers;

[ApiController]
[Route("api/ai")]
[Authorize]
public class AiController(IAiService aiService) : ControllerBase
{
    private readonly IAiService _aiService = aiService;

    [HttpPost("recommend")]
    public async Task<IActionResult> Recommend(
        [FromBody] RecommendRequestDto request,
        CancellationToken cancellationToken)
    {
        var userId = GetUserId();

        if (userId == null)
            return Unauthorized();

        if (request == null ||
            string.IsNullOrWhiteSpace(request.Text) ||
            request.Text.Length > 500)
        {
            return BadRequest(new
            {
                statusCode = 400,
                message = "Матн бояд аз 1 то 500 аломат бошад.",
                data = (object?)null
            });
        }

        try
        {
            var result = await _aiService.RecommendAsync(
                userId.Value,
                request,
                cancellationToken);

            return Ok(new
            {
                statusCode = 200,
                message = "OK",
                data = result
            });
        }
        catch (ArgumentException)
        {
            return BadRequest(new
            {
                statusCode = 400,
                message = "Файл ё матн нодуруст аст.",
                data = (object?)null
            });
        }
        catch (HttpRequestException ex)
        {
            return ProviderError(ex);
        }
        catch (TaskCanceledException ex) when (!cancellationToken.IsCancellationRequested)
        {
            // Gemini did not answer in time.
            return ProviderError(new HttpRequestException(ex.Message, ex));
        }
    }

    [HttpPost("search-by-media")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> SearchByMedia(
        IFormFile? file,
        CancellationToken cancellationToken)
    {
        var userId = GetUserId();

        if (userId == null)
            return Unauthorized();

        if (file == null || file.Length == 0)
        {
            return BadRequest(new
            {
                statusCode = 400,
                message = "Файл интихоб нашудааст.",
                data = (object?)null
            });
        }

        var extension = Path.GetExtension(file.FileName)
            .ToLowerInvariant();

        var isImage = extension is ".jpg" or ".jpeg" or ".png" or ".webp";
        var isVideo = extension == ".mp4";

        if (!isImage && !isVideo)
        {
            return BadRequest(new
            {
                statusCode = 400,
                message = "Формати файл дастгирӣ намешавад.",
                data = (object?)null
            });
        }

        const long maxImageSize = 5 * 1024 * 1024;
        const long maxVideoSize = 10 * 1024 * 1024;

        if (isImage && file.Length > maxImageSize)
        {
            return BadRequest(new
            {
                statusCode = 400,
                message = "Андозаи акс набояд аз 5 MB зиёд бошад.",
                data = (object?)null
            });
        }

        if (isVideo && file.Length > maxVideoSize)
        {
            return BadRequest(new
            {
                statusCode = 400,
                message = "Андозаи видео набояд аз 10 MB зиёд бошад.",
                data = (object?)null
            });
        }

        var contentType = extension switch
        {
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".webp" => "image/webp",
            ".mp4" => "video/mp4",
            _ => throw new InvalidOperationException()
        };

        await using var memoryStream = new MemoryStream();

        await file.CopyToAsync(memoryStream, cancellationToken);

        var mediaFile = new MediaFile(
            memoryStream.ToArray(),
            contentType);

        try
        {
            var result = isImage
                ? await _aiService.SearchByMediaAsync(
                    userId.Value,
                    mediaFile,
                    cancellationToken)
                : await _aiService.SearchByVideoAsync(
                    userId.Value,
                    mediaFile,
                    cancellationToken);

            return Ok(new
            {
                statusCode = 200,
                message = "OK",
                data = result
            });
        }
        catch (ArgumentException)
        {
            return BadRequest(new
            {
                statusCode = 400,
                message = "Файл ё матн нодуруст аст.",
                data = (object?)null
            });
        }
        catch (HttpRequestException ex)
        {
            return ProviderError(ex);
        }
        catch (TaskCanceledException ex) when (!cancellationToken.IsCancellationRequested)
        {
            // Gemini did not answer in time.
            return ProviderError(new HttpRequestException(ex.Message, ex));
        }
    }

    private IActionResult ProviderError(HttpRequestException ex)
    {
        var statusCode = ex.StatusCode == HttpStatusCode.TooManyRequests
            ? StatusCode(429, new
            {
                statusCode = 429,
                message = "Лимити дархостҳои AI зиёд шуд.",
                data = (object?)null
            })
            : StatusCode(502, new
            {
                statusCode = 502,
                message = "Хатогӣ дар хизмати AI.",
                data = (object?)null
            });

        return statusCode;
    }

    private int? GetUserId()
    {
        var value = User.FindFirstValue(ClaimTypes.NameIdentifier)
                    ?? User.FindFirstValue("sub");

        return int.TryParse(value, out var userId)
            ? userId
            : null;
    }
}
