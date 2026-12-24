namespace Application.Interfaces.Services;

/// <summary>
/// The browser cannot send the Authorization header for a video, so access is given by a signed token in the link.
/// </summary>
public interface IVideoTokenService
{
    string CreateToken(string videoUrl);
    bool IsValid(string? token, string videoUrl);
}
