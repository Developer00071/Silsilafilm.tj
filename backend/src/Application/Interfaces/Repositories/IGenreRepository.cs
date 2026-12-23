using Application.DTOs.Genres;

namespace Application.Interfaces.Repositories;

public interface IGenreRepository
{
    Task<List<GetGenreDto>> GetAllAsync(CancellationToken ct);
}
