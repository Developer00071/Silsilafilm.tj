using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace Infrastructure.Options;

public class JwtOptions
{
    public const string SectionName = "Jwt";
    public const int MinKeyLength = 32;

    public string Key { get; init; } = string.Empty;
    public string Issuer { get; init; } = string.Empty;
    public string Audience { get; init; } = string.Empty;
    public int ExpiresHours { get; init; } = 24;

    public SymmetricSecurityKey GetSigningKey() => new(Encoding.UTF8.GetBytes(Key));
}
