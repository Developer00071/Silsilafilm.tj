using Application.Interfaces.Repositories;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SilsilaFilm.Domain.Entities;

namespace Infrastructure.Repositories;

public class HallRepository(DataContext context) : IHallRepository
{
    public async Task<IReadOnlyList<Hall>> GetAllAsync(
        CancellationToken cancellationToken)
    {
        return await context.Halls
            .AsNoTracking()
            .OrderBy(h => h.Name)
            .ToListAsync(cancellationToken);
    }

    public Task<Hall?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken)
    {
        return context.Halls
            .AsNoTracking()
            .FirstOrDefaultAsync(h => h.Id == id, cancellationToken);
    }
}