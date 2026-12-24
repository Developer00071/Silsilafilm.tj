using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Application.Interfaces.Services;
using Infrastructure.Options;
using Microsoft.Extensions.Options;

namespace Infrastructure.Services;

/// <summary>Token format: "expires.signature". The signature covers the file path and the time.</summary>
public class VideoTokenService(IOptions<JwtOptions> options) : IVideoTokenService
{
    private const string Purpose = "video";
    private static readonly TimeSpan Lifetime = TimeSpan.FromHours(6);

    private readonly byte[] _key = Encoding.UTF8.GetBytes(options.Value.Key);

    public string CreateToken(string videoUrl)
    {
        var expires = DateTimeOffset.UtcNow.Add(Lifetime).ToUnixTimeSeconds();
        return $"{expires}.{Sign(videoUrl, expires)}";
    }

    public bool IsValid(string? token, string videoUrl)
    {
        var parts = token?.Split('.');

        if (parts is not [var time, var signature]
            || !long.TryParse(time, NumberStyles.None, CultureInfo.InvariantCulture, out var expires)
            || expires < DateTimeOffset.UtcNow.ToUnixTimeSeconds())
            return false;

        // Constant-time comparison: the response time must not help to guess the signature.
        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(signature),
            Encoding.UTF8.GetBytes(Sign(videoUrl, expires)));
    }

    private string Sign(string videoUrl, long expires) =>
        Convert.ToHexString(HMACSHA256.HashData(_key, Encoding.UTF8.GetBytes($"{Purpose}|{videoUrl}|{expires}")));
}
