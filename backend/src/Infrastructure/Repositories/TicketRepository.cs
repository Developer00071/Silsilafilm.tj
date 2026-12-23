using Application.Interfaces.Repositories;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SilsilaFilm.Domain.Entities;

namespace Infrastructure.Repositories;

public class TicketRepository(DataContext context) : ITicketRepository
{
    public async Task<IReadOnlyList<Ticket>> GetByShowtimeAsync(
        int showtimeId,
        CancellationToken cancellationToken)
    {
        return await context.Tickets
            .AsNoTracking()
            .Where(t => t.ShowtimeId == showtimeId)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Ticket>> GetByUserIdAsync(
        int userId,
        CancellationToken cancellationToken)
    {
        return await context.Tickets
            .AsNoTracking()
            .Include(t => t.Showtime)
                .ThenInclude(s => s.Movie)
            .Include(t => t.Showtime)
                .ThenInclude(s => s.Hall)
            .Where(t => t.UserId == userId)
            .OrderByDescending(t => t.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<bool> TryAddRangeAsync(
        IEnumerable<Ticket> tickets,
        CancellationToken cancellationToken)
    {
        context.Tickets.AddRange(tickets);

        try
        {
            await context.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateException ex) when (
            ex.InnerException is PostgresException
            {
                SqlState: PostgresErrorCodes.UniqueViolation
            })
        {
            context.ChangeTracker.Clear();
            return false;
        }
    }
}