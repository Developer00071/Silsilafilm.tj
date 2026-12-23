
using Application.Interfaces.Repositories;

namespace Infrastructure.Services;

public class FakeAiClient : IAiClient
{
    public Task<string> GenerateAsync(
        string prompt,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        const string response = """
        [
            {
                "movieId": 1,
                "reason": "Филми ҷолиб бо сюжети фантастикӣ."
            }
        ]
        """;

        return Task.FromResult(response);
    }

    public Task<string> GenerateWithImageAsync(
        string prompt,
        byte[] imageContent,
        string contentType,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        const string response = """
        [
            {
                "title": "Inception",
                "year": 2010,
                "confidence": 0.95
            }
        ]
        """;

        return Task.FromResult(response);
    }

    public Task<string> GenerateWithVideoAsync(
        string prompt,
        byte[] videoContent,
        string contentType,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        const string response = """
        [
            {
                "title": "Inception",
                "year": 2010,
                "confidence": 0.95
            }
        ]
        """;

        return Task.FromResult(response);
    }
}
