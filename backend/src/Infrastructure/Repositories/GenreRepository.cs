using Application.DTOs.Genres;
using Application.Interfaces.Repositories;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Repositories;

public class GenreRepository(DataContext context) : IGenreRepository
{
    public async Task<List<GetGenreDto>> GetAllAsync(CancellationToken ct)
    {
        return await context.Genres.AsNoTracking()
            .OrderBy(g => g.Name)
            .Select(g => new GetGenreDto(g.Id, g.Name))
            .ToListAsync(ct);
    }
}
