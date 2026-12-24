using System.Linq.Expressions;
using Application.DTOs.Movies;
using Domain.Entities;

namespace Infrastructure.Repositories;

internal static class MovieProjections
{
    public static readonly Expression<Func<Movie, MovieCardDto>> ToCard = m => new MovieCardDto
    {
        Id = m.Id,
        Title = m.Title,
        PosterUrl = m.PosterUrl,
        ReleaseYear = m.ReleaseYear,
        Rating = m.Rating,
        IsOnline = !string.IsNullOrEmpty(m.VideoUrl),
        Genres = m.MovieGenres
            .OrderBy(mg => mg.Genre!.Name)
            .Select(mg => mg.Genre!.Name)
            .ToList()
    };
}
