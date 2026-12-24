using System.Linq.Expressions;
using Application.DTOs.Movies;
using Application.Filters;
using Application.Interfaces.Repositories;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Infrastructure.Repositories;

public class MovieRepository(DataContext context) : IMovieRepository
{
    public async Task<(List<MovieCardDto> Movies, int TotalRecords)> GetAllAsync(MovieFilter filter, CancellationToken ct)
    {
        var query = context.Movies.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var pattern = $"%{filter.Search.Trim()}%";
            query = query.Where(m => EF.Functions.ILike(m.Title, pattern)
                || EF.Functions.ILike(m.OriginalTitle, pattern));
        }

        if (filter.GenreId.HasValue)
            query = query.Where(m => m.MovieGenres.Any(mg => mg.GenreId == filter.GenreId));

        if (filter.OnlineOnly == true)
            query = query.Where(m => !string.IsNullOrEmpty(m.VideoUrl));

        var totalRecords = await query.CountAsync(ct);
        var movies = await query.OrderBy(m => m.Id)
            .Skip((filter.PageNumber - 1) * filter.PageSize)
            .Take(filter.PageSize)
            .Select(ToCard())
            .ToListAsync(ct);

        return (movies, totalRecords);
    }

    public async Task<MovieDetailsDto?> GetByIdAsync(int id, CancellationToken ct)
    {
        return await context.Movies.AsNoTracking()
            .Where(m => m.Id == id)
            .Select(m => new MovieDetailsDto
            {
                Id = m.Id,
                Title = m.Title,
                PosterUrl = m.PosterUrl,
                ReleaseYear = m.ReleaseYear,
                Rating = m.Rating,
                IsOnline = !string.IsNullOrEmpty(m.VideoUrl),
                Genres = context.Genres.AsNoTracking()
                    .Where(g => g.MovieGenres.Any(mg => mg.MovieId == m.Id))
                    .OrderBy(g => g.Name)
                    .Select(g => g.Name)
                    .ToList(),
                OriginalTitle = m.OriginalTitle,
                Description = m.Description,
                BackdropUrl = m.BackdropUrl,
                DurationMinutes = m.DurationMinutes,
                TrailerUrl = m.TrailerUrl,
                VideoUrl = m.VideoUrl
            })
            .FirstOrDefaultAsync(ct);
    }

    public Task<List<MovieCardDto>> GetNewAsync(int count, CancellationToken ct)
    {
        return context.Movies.AsNoTracking()
            .OrderByDescending(m => m.PremiereDate.HasValue)
            .ThenByDescending(m => m.PremiereDate)
            .ThenByDescending(m => m.ReleaseYear)
            .ThenByDescending(m => m.Id)
            .Take(count)
            .Select(ToCard())
            .ToListAsync(ct);
    }

    public Task<MovieCardDto?> GetCardByExternalIdAsync(int externalId, CancellationToken ct)
    {
        return context.Movies.AsNoTracking()
            .Where(m => m.ExternalId == externalId)
            .Select(ToCard())
            .FirstOrDefaultAsync(ct);
    }

    public Task<HashSet<int>> GetExternalIdsAsync(CancellationToken ct)
    {
        return context.Movies
            .Where(m => m.ExternalId.HasValue)
            .Select(m => m.ExternalId!.Value)
            .ToHashSetAsync(ct);
    }

    public Task<List<int>> GetIncompleteExternalIdsAsync(CancellationToken ct)
    {
        return context.Movies
            .Where(m => m.ExternalId.HasValue && m.TrailerUrl == null && m.UpdatedAt == null)
            .Select(m => m.ExternalId!.Value)
            .ToListAsync(ct);
    }

    public async Task<bool> TryAddFromExternalAsync(MovieInfoDto info, CancellationToken ct)
    {
        var movie = new Movie { ExternalId = info.ExternalId, PremiereDate = info.PremiereDate };
        Apply(movie, info);

        foreach (var genre in await GetOrCreateGenresAsync(info.Genres, ct))
            movie.MovieGenres.Add(new MovieGenre { Genre = genre });

        context.Movies.Add(movie);

        try
        {
            await context.SaveChangesAsync(ct);
            return true;
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
                                           {
                                               SqlState: PostgresErrorCodes.UniqueViolation
                                           })
        {
            context.ChangeTracker.Clear();
            return false;
        }
    }

    public async Task<bool> UpdateFromExternalAsync(MovieInfoDto info, CancellationToken ct)
    {
        var movie = await context.Movies.FirstOrDefaultAsync(m => m.ExternalId == info.ExternalId, ct);

        if (movie is null)
            return false;

        Apply(movie, info);

        // Marks the movie as updated even when nothing changed, so it is not requested again.
        context.Entry(movie).State = EntityState.Modified;
        await context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> UpdateVideoAsync(int id, string videoUrl, CancellationToken ct)
    {
        var movie = await context.Movies.FirstOrDefaultAsync(m => m.Id == id, ct);

        if (movie is null)
            return false;

        movie.VideoUrl = videoUrl;
        await context.SaveChangesAsync(ct);
        return true;
    }

    /// <summary>VideoUrl is not touched: it is set only by the admin.</summary>
    private static void Apply(Movie movie, MovieInfoDto info)
    {
        movie.Title = info.Title;
        movie.OriginalTitle = info.OriginalTitle;
        movie.PosterUrl = info.PosterUrl ?? movie.PosterUrl;
        movie.BackdropUrl = info.BackdropUrl ?? movie.BackdropUrl;
        movie.TrailerUrl = info.TrailerUrl ?? movie.TrailerUrl;
        movie.ReleaseYear = info.ReleaseYear ?? movie.ReleaseYear;
        movie.DurationMinutes = info.DurationMinutes ?? movie.DurationMinutes;

        if (info.Description.Length > 0)
            movie.Description = info.Description;

        if (info.Rating > 0)
            movie.Rating = info.Rating;
    }

    private async Task<List<Genre>> GetOrCreateGenresAsync(IReadOnlyList<string> names, CancellationToken ct)
    {
        var genres = await context.Genres.Where(g => names.Contains(g.Name)).ToListAsync(ct);
        var missing = names.Except(genres.Select(g => g.Name)).Select(name => new Genre { Name = name });

        return [.. genres, .. missing];
    }

    private Expression<Func<Movie, MovieCardDto>> ToCard()
    {
        return m => new MovieCardDto
    {
        Id = m.Id,
        Title = m.Title,
        PosterUrl = m.PosterUrl,
        ReleaseYear = m.ReleaseYear,
        Rating = m.Rating,
        IsOnline = !string.IsNullOrEmpty(m.VideoUrl),
        Genres = context.Genres.AsNoTracking()
            .Where(g => g.MovieGenres.Any(mg => mg.MovieId == m.Id))
            .OrderBy(g => g.Name)
            .Select(g => g.Name)
            .ToList()
    };
    }
}
