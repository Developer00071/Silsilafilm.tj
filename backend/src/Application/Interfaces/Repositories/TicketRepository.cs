using Domain.Entities;
using SilsilaFilm.Domain.Entities;

namespace Application.Interfaces.Repositories;

public interface ITicketRepository
{
    Task<IReadOnlyList<Ticket>> GetByShowtimeAsync(int showtimeId, CancellationToken cancellationToken);

    Task<IReadOnlyList<Ticket>> GetByUserIdAsync(int userId, CancellationToken cancellationToken);

    Task<bool> TryAddRangeAsync(IEnumerable<Ticket> tickets, CancellationToken cancellationToken);
}