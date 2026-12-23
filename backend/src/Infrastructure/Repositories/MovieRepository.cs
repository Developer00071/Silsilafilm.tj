using Application.DTOs.Movies;
using Application.Filters;
using Application.Interfaces.Repositories;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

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
            .Select(m => new MovieCardDto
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
            })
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
}
