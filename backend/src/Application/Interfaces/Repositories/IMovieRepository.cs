using Application.DTOs.Movies;
using Application.Filters;

namespace Application.Interfaces.Repositories;

public interface IMovieRepository
{
    Task<(List<MovieCardDto> Movies, int TotalRecords)> GetAllAsync(MovieFilter filter, CancellationToken ct);
    Task<MovieDetailsDto?> GetByIdAsync(int id, CancellationToken ct);
}
