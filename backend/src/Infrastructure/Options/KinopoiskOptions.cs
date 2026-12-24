namespace Infrastructure.Options;

public class KinopoiskOptions
{
    public const string SectionName = "Kinopoisk";

    public string ApiKey { get; init; } = string.Empty;
    public string BaseUrl { get; init; } = "https://kinopoiskapiunofficial.tech";
}
