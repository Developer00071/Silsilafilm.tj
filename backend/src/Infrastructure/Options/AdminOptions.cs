namespace Infrastructure.Options;

public class AdminOptions
{
    public const string SectionName = "Admin";

    public string Email { get; init; } = string.Empty;
    public string Password { get; init; } = string.Empty;
}
