namespace Application.Interfaces.Repositories;

public interface IAiClient
{
    Task<string> GenerateAsync(
        string prompt,
        CancellationToken cancellationToken);

    Task<string> GenerateWithImageAsync(
        string prompt,
        byte[] imageContent,
        string contentType,
        CancellationToken cancellationToken);

    Task<string> GenerateWithVideoAsync(
        string prompt,
        byte[] videoContent,
        string contentType,
        CancellationToken cancellationToken);
}