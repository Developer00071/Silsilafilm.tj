using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using Application.DTOs.Movies;
using Application.Interfaces.Services;
using Infrastructure.Options;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Infrastructure.Services;

public partial class KinopoiskClient(
    HttpClient httpClient,
    IOptions<KinopoiskOptions> options,
    ILogger<KinopoiskClient> logger) : IMovieInfoClient
{
    private const string YouTube = "YOUTUBE";
    private const string FilmType = "FILM";

    // The strictest limit of the source is 5 requests per second.
    private static readonly TimeSpan RequestDelay = TimeSpan.FromMilliseconds(220);

    private readonly KinopoiskOptions _options = options.Value;

    public async Task<IReadOnlyList<MovieReferenceDto>> GetPremieresAsync(int year, int month, CancellationToken ct)
    {
        var monthName = CultureInfo.InvariantCulture.DateTimeFormat.GetMonthName(month).ToUpperInvariant();
        var response = await GetAsync<ItemsResponse<PremiereItem>>(
            $"/api/v2.2/films/premieres?year={year}&month={monthName}", ct);

        return response?.Items?
            .Select(item => new MovieReferenceDto(item.KinopoiskId, ParseDate(item.PremiereRu)))
            .ToList() ?? [];
    }

    public async Task<IReadOnlyList<MovieReferenceDto>> GetPopularAsync(int page, CancellationToken ct)
    {
        var response = await GetAsync<ItemsResponse<CollectionItem>>(
            $"/api/v2.2/films/collections?type=TOP_POPULAR_MOVIES&page={page}", ct);

        return response?.Items?.Select(item => new MovieReferenceDto(item.KinopoiskId)).ToList() ?? [];
    }

    public async Task<MovieInfoDto?> GetDetailsAsync(int externalId, CancellationToken ct)
    {
        var film = await GetAsync<Film>($"/api/v2.2/films/{externalId}", ct);
        var title = FirstText(film?.NameRu, film?.NameEn, film?.NameOriginal);

        if (film is null || title is null)
            return null;

        var videos = await GetAsync<ItemsResponse<VideoItem>>($"/api/v2.2/films/{externalId}/videos", ct);

        return new MovieInfoDto
        {
            ExternalId = externalId,
            Title = title,
            OriginalTitle = FirstText(film.NameOriginal, film.NameEn) ?? title,
            Description = FirstText(film.Description, film.ShortDescription) ?? string.Empty,
            PosterUrl = FirstText(film.PosterUrl),
            BackdropUrl = FirstText(film.CoverUrl),
            TrailerUrl = SelectTrailer(videos?.Items),
            ReleaseYear = film.Year,
            DurationMinutes = film.FilmLength,
            Rating = film.RatingKinopoisk ?? 0,
            Genres = film.Genres?.Select(g => g.Genre?.Trim() ?? string.Empty)
                .Where(name => name.Length > 0).Distinct().ToList() ?? []
        };
    }

    public async Task<IReadOnlyList<MovieReferenceDto>> SearchAsync(string title, CancellationToken ct)
    {
        var response = await SearchByKeywordAsync(title, ct);

        // Series are skipped: the catalog has only movies.
        return response?.Films?
            .Where(film => film.Type is null or FilmType)
            .Select(film => new MovieReferenceDto(film.FilmId))
            .ToList() ?? [];
    }

    public async Task<int?> FindIdAsync(string title, int? year, CancellationToken ct)
    {
        var response = await SearchByKeywordAsync(title, ct);

        // The source returns similar titles too, so the name must be the same.
        return response?.Films?
            .Where(film => IsSameTitle(film.NameEn, title) || IsSameTitle(film.NameRu, title))
            .Select(film => new { film.FilmId, Year = int.TryParse(film.Year, out var y) ? y : (int?)null })
            .Where(film => year is null || film.Year is null || Math.Abs(film.Year.Value - year.Value) <= 1)
            .OrderBy(film => Math.Abs((film.Year ?? 0) - (year ?? 0)))
            .Select(film => (int?)film.FilmId)
            .FirstOrDefault();
    }

    private Task<SearchResponse?> SearchByKeywordAsync(string title, CancellationToken ct) =>
        GetAsync<SearchResponse>(
            $"/api/v2.1/films/search-by-keyword?keyword={Uri.EscapeDataString(title)}&page=1", ct);

    private async Task<T?> GetAsync<T>(string path, CancellationToken ct) where T : class
    {
        if (string.IsNullOrWhiteSpace(_options.ApiKey))
            throw new HttpRequestException("Kinopoisk:ApiKey is not set.", null, HttpStatusCode.Unauthorized);

        await Task.Delay(RequestDelay, ct);

        using var request = new HttpRequestMessage(HttpMethod.Get, _options.BaseUrl + path);
        request.Headers.Add("X-API-KEY", _options.ApiKey);
        using var response = await httpClient.SendAsync(request, ct);

        if (response.StatusCode == HttpStatusCode.NotFound)
            return null;

        if (!response.IsSuccessStatusCode)
            logger.LogWarning("Kinopoisk answered {StatusCode} for {Path}", (int)response.StatusCode, path);

        // 402 means that the daily quota is used up.
        if (response.StatusCode is HttpStatusCode.PaymentRequired or HttpStatusCode.TooManyRequests)
            throw new HttpRequestException("Kinopoisk limit is reached.", null, HttpStatusCode.TooManyRequests);

        response.EnsureSuccessStatusCode();

        try
        {
            return await response.Content.ReadFromJsonAsync<T>(ct);
        }
        catch (JsonException ex)
        {
            throw new HttpRequestException("Kinopoisk returned invalid JSON.", ex, HttpStatusCode.BadGateway);
        }
    }

    /// <summary>Returns a link that can be shown inside a page.</summary>
    private static string? SelectTrailer(IEnumerable<VideoItem>? videos) => videos?
        .Where(video => video.Site == YouTube)
        .OrderByDescending(video => video.Name?.Contains("трейлер", StringComparison.OrdinalIgnoreCase) == true)
        .Select(video => YouTubeIdRegex().Match(video.Url ?? string.Empty))
        .Where(match => match.Success)
        .Select(match => $"https://www.youtube.com/embed/{match.Groups[1].Value}")
        .FirstOrDefault();

    private static string? FirstText(params string?[] values) =>
        values.FirstOrDefault(value => !string.IsNullOrWhiteSpace(value))?.Trim();

    private static bool IsSameTitle(string? left, string right) =>
        string.Equals(left?.Trim(), right.Trim(), StringComparison.OrdinalIgnoreCase);

    private static DateOnly? ParseDate(string? value) =>
        DateOnly.TryParse(value, CultureInfo.InvariantCulture, out var date) ? date : null;

    [GeneratedRegex(@"(?:v=|/v/|/embed/|youtu\.be/)([\w-]{11})")]
    private static partial Regex YouTubeIdRegex();

    private record ItemsResponse<T>(List<T>? Items);
    private record PremiereItem(int KinopoiskId, string? PremiereRu);
    private record CollectionItem(int KinopoiskId);
    private record VideoItem(string? Url, string? Name, string? Site);
    private record GenreItem(string? Genre);
    private record SearchResponse(List<SearchItem>? Films);
    private record SearchItem(int FilmId, string? NameRu, string? NameEn, string? Year, string? Type);
    private record Film(
        string? NameRu, string? NameEn, string? NameOriginal, string? PosterUrl, string? CoverUrl,
        string? Description, string? ShortDescription, int? Year, int? FilmLength, decimal? RatingKinopoisk,
        List<GenreItem>? Genres);
}
