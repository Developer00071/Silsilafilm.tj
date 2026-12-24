using System.Net;
using Application.DTOs.Movies;
using Application.Filters;
using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Application.Responses;

namespace Application.Services;

public class MovieImportService(
    IMovieRepository repository,
    IMovieInfoClient client) : IMovieImportService
{
    private const int MaxPopularPages = 10;
    private const int LookupPageSize = 50;

    // A new movie costs two requests of the daily quota.
    private const int MaxSearchResults = 5;

    public async Task<Response<ImportResultDto>> ImportAsync(int count, CancellationToken ct)
    {
        var (added, updated) = (0, 0);

        try
        {
            // Movies that were added by hand get a trailer, a cover and a real description.
            foreach (var externalId in await repository.GetIncompleteExternalIdsAsync(ct))
            {
                var info = await client.GetDetailsAsync(externalId, ct);

                if (info is not null && await repository.UpdateFromExternalAsync(info, ct))
                    updated++;
            }

            foreach (var reference in await SelectNewMoviesAsync(count, ct))
            {
                var info = await client.GetDetailsAsync(reference.ExternalId, ct);

                if (info is null)
                    continue;

                // Every movie is saved at once: if the import stops, the loaded part is not lost.
                if (await repository.TryAddFromExternalAsync(info with { PremiereDate = reference.PremiereDate }, ct))
                    added++;
            }
        }
        catch (Exception ex) when (IsSourceError(ex, ct))
        {
            var isLimit = ex is HttpRequestException { StatusCode: HttpStatusCode.TooManyRequests };

            if (added + updated == 0)
                return Response<ImportResultDto>.Fail(HttpStatusCode.BadGateway, GetErrorMessage(ex));

            return Response<ImportResultDto>.Success(
                new ImportResultDto(added, updated, isLimit), $"Загружена только часть фильмов. {GetErrorMessage(ex)}");
        }

        return Response<ImportResultDto>.Success(new ImportResultDto(added, updated, false));
    }

    public async Task<Response<List<MovieCardDto>>> SearchAsync(string title, CancellationToken ct)
    {
        var cards = new List<MovieCardDto>();

        try
        {
            foreach (var reference in (await client.SearchAsync(title.Trim(), ct)).Take(MaxSearchResults))
            {
                var card = await GetOrImportAsync(reference.ExternalId, ct);

                if (card is not null)
                    cards.Add(card);
            }
        }
        catch (Exception ex) when (IsSourceError(ex, ct))
        {
            // What was found before the error is still shown.
            if (cards.Count == 0)
                return Response<List<MovieCardDto>>.Fail(HttpStatusCode.BadGateway, GetErrorMessage(ex));
        }

        return Response<List<MovieCardDto>>.Success(cards);
    }

    public async Task<MovieCardDto?> FindOrImportAsync(string title, int? year, CancellationToken ct)
    {
        var existing = await FindInCatalogAsync(title, year, ct);

        if (existing is not null)
            return existing;

        try
        {
            var externalId = await client.FindIdAsync(title, year, ct);

            // The movie can already be in the catalog under another title.
            return externalId is null ? null : await GetOrImportAsync(externalId.Value, ct);
        }
        catch (Exception ex) when (IsSourceError(ex, ct))
        {
            // The movie name is still useful to the user, so the search does not fail.
            return null;
        }
    }

    private async Task<MovieCardDto?> GetOrImportAsync(int externalId, CancellationToken ct)
    {
        var card = await repository.GetCardByExternalIdAsync(externalId, ct);

        if (card is not null)
            return card;

        var info = await client.GetDetailsAsync(externalId, ct);

        if (info is null)
            return null;

        await repository.TryAddFromExternalAsync(info, ct);
        return await repository.GetCardByExternalIdAsync(externalId, ct);
    }

    private async Task<MovieCardDto?> FindInCatalogAsync(string title, int? year, CancellationToken ct)
    {
        var (movies, _) = await repository.GetAllAsync(
            new MovieFilter { Search = title, PageSize = LookupPageSize }, ct);

        // Release years may differ by one between countries.
        return movies
            .Where(m => year is null || m.ReleaseYear is null || Math.Abs(m.ReleaseYear.Value - year.Value) <= 1)
            .OrderBy(m => Math.Abs((m.ReleaseYear ?? 0) - (year ?? 0)))
            .FirstOrDefault();
    }

    /// <summary>Half of the movies are premieres of this month, the rest are popular ones.</summary>
    private async Task<IReadOnlyList<MovieReferenceDto>> SelectNewMoviesAsync(int count, CancellationToken ct)
    {
        var known = await repository.GetExternalIdsAsync(ct);
        var today = DateTime.UtcNow;

        var selected = (await client.GetPremieresAsync(today.Year, today.Month, ct))
            .Where(m => known.Add(m.ExternalId))
            .Take((count + 1) / 2)
            .ToList();

        for (var page = 1; page <= MaxPopularPages && selected.Count < count; page++)
        {
            var popular = await client.GetPopularAsync(page, ct);

            if (popular.Count == 0)
                break;

            selected.AddRange(popular.Where(m => known.Add(m.ExternalId)).Take(count - selected.Count));
        }

        return selected;
    }

    /// <summary>A timeout is also a source error, but a request cancelled by the user is not.</summary>
    private static bool IsSourceError(Exception ex, CancellationToken ct) =>
        ex is HttpRequestException || (ex is TaskCanceledException && !ct.IsCancellationRequested);

    private static string GetErrorMessage(Exception ex) => (ex as HttpRequestException)?.StatusCode switch
    {
        HttpStatusCode.TooManyRequests => "Лимит запросов к Кинопоиску исчерпан",
        HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden => "Ключ Кинопоиска не задан или неверный",
        _ => "Кинопоиск не ответил"
    };
}
