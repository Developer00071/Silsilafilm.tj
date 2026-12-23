
using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Application.Interfaces.Repositories;
using Infrastructure.Options;
using Microsoft.Extensions.Options;

namespace Infrastructure.Services;

public class GeminiClient(
    HttpClient httpClient,
    IOptions<GeminiOptions> options) : IAiClient
{
    private readonly HttpClient _httpClient = httpClient;
    private readonly GeminiOptions _options = options.Value;

    public Task<string> GenerateAsync(
        string prompt,
        CancellationToken cancellationToken)
    {
        return SendRequestAsync(
            [
                new { text = prompt }
            ],
            cancellationToken);
    }

    public Task<string> GenerateWithImageAsync(
        string prompt,
        byte[] imageContent,
        string contentType,
        CancellationToken cancellationToken)
    {
        return SendRequestAsync(
            [
                new { text = prompt },
                new
                {
                    inline_data = new
                    {
                        mime_type = contentType,
                        data = Convert.ToBase64String(imageContent)
                    }
                }
            ],
            cancellationToken);
    }

    public Task<string> GenerateWithVideoAsync(
        string prompt,
        byte[] videoContent,
        string contentType,
        CancellationToken cancellationToken)
    {
        return SendRequestAsync(
            [
                new { text = prompt },
                new
                {
                    inline_data = new
                    {
                        mime_type = contentType,
                        data = Convert.ToBase64String(videoContent)
                    }
                }
            ],
            cancellationToken);
    }

    private async Task<string> SendRequestAsync(
        object[] parts,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(_options.ApiKey))
            throw new InvalidOperationException(
                "Gemini API key is not configured.");

        if (string.IsNullOrWhiteSpace(_options.Model))
            throw new InvalidOperationException(
                "Gemini model is not configured.");

        var url =
            $"https://generativelanguage.googleapis.com/v1beta/models/{_options.Model}:generateContent";

        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            url);

        request.Headers.Add(
            "x-goog-api-key",
            _options.ApiKey);

        request.Content = JsonContent.Create(new
        {
            contents = new[]
            {
                new { parts }
            },
            generationConfig = new
            {
                responseMimeType = "application/json"
            }
        });

        using var response = await _httpClient.SendAsync(
            request,
            cancellationToken);

        var responseBody = await response.Content.ReadAsStringAsync(
            cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            var statusCode = response.StatusCode == HttpStatusCode.TooManyRequests
                ? HttpStatusCode.TooManyRequests
                : HttpStatusCode.BadGateway;

            throw new HttpRequestException(
                $"Gemini request failed with status {(int)response.StatusCode}.",
                null,
                statusCode);
        }

        try
        {
            using var document = JsonDocument.Parse(responseBody);

            var root = document.RootElement;

            if (!root.TryGetProperty("candidates", out var candidates) ||
                candidates.ValueKind != JsonValueKind.Array ||
                candidates.GetArrayLength() == 0)
            {
                throw new HttpRequestException(
                    "Gemini returned no candidates.",
                    null,
                    HttpStatusCode.BadGateway);
            }

            var candidate = candidates[0];

            if (!candidate.TryGetProperty("content", out var content) ||
                !content.TryGetProperty("parts", out var responseParts) ||
                responseParts.ValueKind != JsonValueKind.Array)
            {
                throw new HttpRequestException(
                    "Gemini returned an invalid response.",
                    null,
                    HttpStatusCode.BadGateway);
            }

            var result = new StringBuilder();

            foreach (var part in responseParts.EnumerateArray())
            {
                if (part.TryGetProperty("text", out var text) &&
                    text.ValueKind == JsonValueKind.String)
                {
                    result.Append(text.GetString());
                }
            }

            if (result.Length == 0)
            {
                throw new HttpRequestException(
                    "Gemini returned an empty response.",
                    null,
                    HttpStatusCode.BadGateway);
            }

            return result.ToString();
        }
        catch (JsonException ex)
        {
            throw new HttpRequestException(
                "Gemini returned invalid JSON.",
                ex,
                HttpStatusCode.BadGateway);
        }
    }
}
