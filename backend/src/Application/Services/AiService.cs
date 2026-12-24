
using System.Net;
using System.Text.Json;
using Application.DTOs.AI;
using Application.DTOs.Movies;
using Application.Filters;
using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Domain.Entities;
using Domain.Enums;

namespace Application.Services;

public class AiService(
    IAiClient aiClient,
    IAiRequestRepository requestRepository,
    IMovieService movieService) : IAiService
{
    private readonly IAiClient _aiClient = aiClient;
    private readonly IAiRequestRepository _requestRepository = requestRepository;
    private readonly IMovieService _movieService = movieService;

    private const int DailyLimit = 20;
    private const int MaxPromptLength = 500;
    private const int MaxImageSize = 5 * 1024 * 1024;
    private const int MaxVideoSize = 10 * 1024 * 1024;
    private const int AiMovieLimit = 100;
    private const int MoviePageSize = 50;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private sealed class AiRecommendationItem
    {
        public int MovieId { get; set; }
        public string Reason { get; set; } = string.Empty;
    }

    public async Task<IReadOnlyList<RecommendationDto>> RecommendAsync(
        int userId,
        RecommendRequestDto request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        if (userId <= 0)
            throw new ArgumentException("Invalid user ID.", nameof(userId));

        var promptText = request.Text?.Trim();

        if (string.IsNullOrWhiteSpace(promptText) ||
            promptText.Length > MaxPromptLength)
        {
            throw new ArgumentException(
                "Text must be between 1 and 500 characters.",
                nameof(request));
        }

        await CheckDailyLimitAsync(userId, cancellationToken);

        var aiRequest = new AiRequest
        {
            UserId = userId,
            Type = AiRequestType.Recommend,
            Prompt = promptText,
            IsSuccess = false
        };

        return await ExecuteAndLogAsync(aiRequest, async () =>
        {
            var movies = await GetMoviesForAiAsync(cancellationToken);

            if (movies.Count == 0)
                return (IReadOnlyList<RecommendationDto>)[];

            var movieList = JsonSerializer.Serialize(
                movies.Select(movie => new
                {
                    movie.Id,
                    movie.Title,
                    movie.ReleaseYear,
                    movie.Genres
                }));

            var prompt = $$"""
                User request:
                {{promptText}}

                Available movies:
                {{movieList}}

                Select up to 5 movies ONLY from this list.
                Never invent movie IDs.
                Return only a valid JSON array.
                Each item must contain:
                {
                  "movieId": 1,
                  "reason": "Причина рекомендации на русском языке"
                }
                The reason must be one sentence in Russian.
                """;

            var response = await _aiClient.GenerateAsync(
                prompt,
                cancellationToken);

            var json = ExtractJsonArray(response);

            var aiResults =
                JsonSerializer.Deserialize<List<AiRecommendationItem>>(
                    json,
                    JsonOptions) ?? [];

            var moviesById = movies
                .GroupBy(movie => movie.Id)
                .ToDictionary(group => group.Key, group => group.First());

            var recommendations = aiResults
                .Where(item =>
                    item is not null &&
                    moviesById.ContainsKey(item.MovieId) &&
                    !string.IsNullOrWhiteSpace(item.Reason))
                .DistinctBy(item => item.MovieId)
                .Take(5)
                .Select(item => new RecommendationDto
                {
                    Movie = moviesById[item.MovieId],
                    Reason = item.Reason.Trim()
                })
                .ToList();

            return recommendations;
        });
    }

    public async Task<IReadOnlyList<MediaSearchResultDto>> SearchByMediaAsync(
        int userId,
        MediaFile file,
        CancellationToken cancellationToken)
    {
        ValidateUserId(userId);
        ArgumentNullException.ThrowIfNull(file);

        ValidateImage(file);

        return await SearchMediaAsync(
            userId,
            file,
            AiRequestType.Photo,
            cancellationToken);
    }

    public async Task<IReadOnlyList<MediaSearchResultDto>> SearchByVideoAsync(
        int userId,
        MediaFile file,
        CancellationToken cancellationToken)
    {
        ValidateUserId(userId);
        ArgumentNullException.ThrowIfNull(file);

        ValidateVideo(file);

        return await SearchMediaAsync(
            userId,
            file,
            AiRequestType.Video,
            cancellationToken);
    }

    private async Task<IReadOnlyList<MediaSearchResultDto>> SearchMediaAsync(
        int userId,
        MediaFile file,
        AiRequestType requestType,
        CancellationToken cancellationToken)
    {
        await CheckDailyLimitAsync(userId, cancellationToken);

        var aiRequest = new AiRequest
        {
            UserId = userId,
            Type = requestType,
            Prompt = requestType == AiRequestType.Photo
                ? "Movie search by image"
                : "Movie search by video",
            IsSuccess = false
        };

        return await ExecuteAndLogAsync(aiRequest, async () =>
        {
            const string imagePrompt = """
                Identify the movie shown in this image.
                Return a JSON array with up to 3 items.
                Each item must contain title, year, confidence.
                Title must be the English movie title.
                Confidence must be between 0 and 1.
                If uncertain, return an empty array.
                Return only valid JSON.
                """;

            const string videoPrompt = """
                Identify the movie shown in this video.
                Return a JSON array with up to 3 items.
                Each item must contain title, year, confidence.
                Title must be the English movie title.
                Confidence must be between 0 and 1.
                If uncertain, return an empty array.
                Return only valid JSON.
                """;

            var prompt = requestType == AiRequestType.Photo
                ? imagePrompt
                : videoPrompt;

            var response = requestType == AiRequestType.Photo
                ? await _aiClient.GenerateWithImageAsync(
                    prompt,
                    file.Content,
                    file.ContentType,
                    cancellationToken)
                : await _aiClient.GenerateWithVideoAsync(
                    prompt,
                    file.Content,
                    file.ContentType,
                    cancellationToken);

            var aiResults = ParseMediaResults(response);

            if (aiResults.Count == 0)
                return (IReadOnlyList<MediaSearchResultDto>)[];

            var movies = await GetAllMoviesForLookupAsync(
                cancellationToken);

            var matchedResults = aiResults
                .Select(result =>
                {
                    var movie = movies.FirstOrDefault(candidate =>
                        string.Equals(
                            candidate.Title?.Trim(),
                            result.Title,
                            StringComparison.OrdinalIgnoreCase) &&
                        (!result.Year.HasValue ||
                         candidate.ReleaseYear == result.Year.Value));

                    return new MediaSearchResultDto
                    {
                        Title = result.Title,
                        Year = result.Year,
                        Confidence = result.Confidence,
                        Movie = movie
                    };
                })
                .OrderByDescending(result => result.Confidence)
                .Take(3)
                .ToList();

            return matchedResults;
        });
    }

    private async Task<List<MovieCardDto>> GetMoviesForAiAsync(
        CancellationToken cancellationToken)
    {
        var firstPage = await _movieService.GetAllAsync(
            new MovieFilter
            {
                PageNumber = 1,
                PageSize = MoviePageSize
            },
            cancellationToken);

        var movies = firstPage.Data?.ToList() ?? [];

        var totalPages = (int)Math.Ceiling(
            firstPage.TotalRecords / (double)MoviePageSize);

        var pagesToLoad = Math.Min(
            totalPages,
            AiMovieLimit / MoviePageSize);

        for (var page = 2; page <= pagesToLoad; page++)
        {
            cancellationToken.ThrowIfCancellationRequested();

            var response = await _movieService.GetAllAsync(
                new MovieFilter
                {
                    PageNumber = page,
                    PageSize = MoviePageSize
                },
                cancellationToken);

            if (response.Data is null || response.Data.Count == 0)
                break;

            movies.AddRange(response.Data);
        }

        return movies
            .DistinctBy(movie => movie.Id)
            .Take(AiMovieLimit)
            .ToList();
    }

    private async Task<List<MovieCardDto>> GetAllMoviesForLookupAsync(
        CancellationToken cancellationToken)
    {
        var firstPage = await _movieService.GetAllAsync(
            new MovieFilter
            {
                PageNumber = 1,
                PageSize = MoviePageSize
            },
            cancellationToken);

        var movies = firstPage.Data?.ToList() ?? [];

        var totalPages = (int)Math.Ceiling(
            firstPage.TotalRecords / (double)MoviePageSize);

        for (var page = 2; page <= totalPages; page++)
        {
            cancellationToken.ThrowIfCancellationRequested();

            var response = await _movieService.GetAllAsync(
                new MovieFilter
                {
                    PageNumber = page,
                    PageSize = MoviePageSize
                },
                cancellationToken);

            if (response.Data is null || response.Data.Count == 0)
                break;

            movies.AddRange(response.Data);
        }

        return movies
            .DistinctBy(movie => movie.Id)
            .ToList();
    }

    private async Task<T> ExecuteAndLogAsync<T>(
        AiRequest aiRequest,
        Func<Task<T>> action)
    {
        Exception? operationException = null;

        try
        {
            var result = await action();

            aiRequest.IsSuccess = true;

            return result;
        }
        catch (JsonException ex)
        {
            var providerException = CreateProviderException(
                "AI returned invalid JSON response.",
                ex);

            operationException = providerException;

            throw providerException;
        }
        catch (Exception ex)
        {
            operationException = ex;
            throw;
        }
        finally
        {
            try
            {
                await _requestRepository.AddAsync(
                    aiRequest,
                    CancellationToken.None);
            }
            catch (Exception saveException)
            {
                if (operationException is not null)
                {
                    operationException.Data["AiRequestSaveException"] =
                        saveException;
                }
                else
                {
                    throw;
                }
            }
        }
    }

    private static IReadOnlyList<MediaSearchResultDto> ParseMediaResults(
        string response)
    {
        var json = ExtractJsonArray(response);

        var results =
            JsonSerializer.Deserialize<List<MediaSearchResultDto>>(
                json,
                JsonOptions) ?? [];

        return results
            .Where(item =>
                item is not null &&
                !string.IsNullOrWhiteSpace(item.Title) &&
                item.Confidence >= 0 &&
                item.Confidence <= 1)
            .DistinctBy(item => new
            {
                Title = item.Title.Trim().ToLowerInvariant(),
                item.Year
            })
            .OrderByDescending(item => item.Confidence)
            .Take(3)
            .Select(item => new MediaSearchResultDto
            {
                Title = item.Title.Trim(),
                Year = item.Year,
                Confidence = item.Confidence
            })
            .ToList();
    }

    private static string ExtractJsonArray(string response)
    {
        if (string.IsNullOrWhiteSpace(response))
            throw CreateProviderException("AI returned an empty response.");

        var trimmed = response.Trim();

        var startIndex = trimmed.IndexOf('[');
        var endIndex = trimmed.LastIndexOf(']');

        if (startIndex < 0 || endIndex < startIndex)
            return trimmed;

        return trimmed[startIndex..(endIndex + 1)];
    }

    private async Task CheckDailyLimitAsync(
        int userId,
        CancellationToken cancellationToken)
    {
        var count = await _requestRepository.GetTodayRequestCountAsync(
            userId,
            cancellationToken);

        if (count >= DailyLimit)
        {
            throw new HttpRequestException(
                "Daily AI request limit reached.",
                null,
                HttpStatusCode.TooManyRequests);
        }
    }

    private static void ValidateUserId(int userId)
    {
        if (userId <= 0)
            throw new ArgumentException(
                "Invalid user ID.",
                nameof(userId));
    }

    private static HttpRequestException CreateProviderException(
        string message,
        Exception? innerException = null)
    {
        return new HttpRequestException(
            message,
            innerException,
            HttpStatusCode.BadGateway);
    }

    private static void ValidateImage(MediaFile file)
    {
        if (file.Content is null || file.Content.Length == 0)
            throw new ArgumentException(
                "Image cannot be empty.",
                nameof(file));

        if (file.Content.Length > MaxImageSize)
            throw new ArgumentException(
                "Image size cannot exceed 5 MB.",
                nameof(file));

        var contentType = file.ContentType?.ToLowerInvariant();

        if (contentType is not ("image/jpeg" or "image/png" or "image/webp"))
            throw new ArgumentException(
                "Unsupported image format.",
                nameof(file));

        if (!IsValidImage(file.Content, contentType))
            throw new ArgumentException(
                "Invalid image content.",
                nameof(file));
    }

    private static void ValidateVideo(MediaFile file)
    {
        if (file.Content is null || file.Content.Length == 0)
            throw new ArgumentException(
                "Video cannot be empty.",
                nameof(file));

        if (file.Content.Length > MaxVideoSize)
            throw new ArgumentException(
                "Video size cannot exceed 10 MB.",
                nameof(file));

        if (!string.Equals(
                file.ContentType,
                "video/mp4",
                StringComparison.OrdinalIgnoreCase))
        {
            throw new ArgumentException(
                "Only MP4 videos are supported.",
                nameof(file));
        }

        if (!IsValidMp4(file.Content))
            throw new ArgumentException(
                "Invalid MP4 video content.",
                nameof(file));
    }

    private static bool IsValidImage(
        byte[] content,
        string contentType)
    {
        return contentType switch
        {
            "image/jpeg" =>
                content.Length >= 3 &&
                content[0] == 0xFF &&
                content[1] == 0xD8 &&
                content[2] == 0xFF,

            "image/png" =>
                content.Length >= 8 &&
                content[0] == 0x89 &&
                content[1] == 0x50 &&
                content[2] == 0x4E &&
                content[3] == 0x47 &&
                content[4] == 0x0D &&
                content[5] == 0x0A &&
                content[6] == 0x1A &&
                content[7] == 0x0A,

            "image/webp" =>
                content.Length >= 12 &&
                content[0] == 0x52 &&
                content[1] == 0x49 &&
                content[2] == 0x46 &&
                content[3] == 0x46 &&
                content[8] == 0x57 &&
                content[9] == 0x45 &&
                content[10] == 0x42 &&
                content[11] == 0x50,

            _ => false
        };
    }

    private static bool IsValidMp4(byte[] content)
    {
        if (content.Length < 12 ||
            content[4] != 0x66 ||
            content[5] != 0x74 ||
            content[6] != 0x79 ||
            content[7] != 0x70)
        {
            return false;
        }

        var boxSize =
            ((uint)content[0] << 24) |
            ((uint)content[1] << 16) |
            ((uint)content[2] << 8) |
            content[3];

        return boxSize >= 8 && boxSize <= content.Length;
    }
}
