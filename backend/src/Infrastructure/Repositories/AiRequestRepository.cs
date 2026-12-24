using Application.Interfaces.Repositories;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Repositories;

public class AiRequestRepository(DataContext dataContext)
    : IAiRequestRepository
{
    private readonly DataContext _context = dataContext;

    public async Task<int> GetTodayRequestCountAsync(
        int userId,
        CancellationToken cancellationToken)
    {
        var today = DateTime.UtcNow.Date;
        var tomorrow = today.AddDays(1);

        return await _context.Set<AiRequest>()
            .CountAsync(x =>
                x.UserId == userId &&
                x.CreatedAt >= today &&
                x.CreatedAt < tomorrow,
                cancellationToken);
    }

    public async Task AddAsync(
        AiRequest request,
        CancellationToken cancellationToken)
    {
        await _context.Set<AiRequest>()
            .AddAsync(request, cancellationToken);

        await _context.SaveChangesAsync(cancellationToken);
    }
}