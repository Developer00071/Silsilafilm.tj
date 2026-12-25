namespace Infrastructure.Options;

public class EmailOptions
{
    public const string SectionName = "Email";

    public string Host { get; init; } = "smtp.gmail.com";
    public int Port { get; init; } = 587;
    public string FromName { get; init; } = "SilsilaFilm";

    /// <summary>The mailbox and its app password are kept only in User Secrets.</summary>
    public string Address { get; init; } = string.Empty;
    public string Password { get; init; } = string.Empty;

    public bool IsConfigured => Address.Length > 0 && Password.Length > 0;
}
